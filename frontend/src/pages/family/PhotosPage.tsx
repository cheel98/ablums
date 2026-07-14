import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { photoApi } from '@/api/photo';
import { useChildStore } from '@/stores/child.store';
import PhotoViewer from '@/components/PhotoViewer';
import { getSupportedImageContentType } from '@/lib/validation';
import {
  AlbumToolbar,
  EmptyState,
  ErrorAlert,
  Loading,
  PageShell,
  PhotoPrintCard,
  SectionPanel,
} from '@/components/ui';
import type { Photo } from '@/types';

const createChecksumWorker = () =>
  new Worker(new URL('../workers/checksum.worker.ts', import.meta.url), {
    type: 'module',
  });

function groupPhotosByMonth(photos: Photo[]) {
  const grouped = new Map<string, Photo[]>();

  photos.forEach((photo) => {
    const date = new Date(photo.takenAt || photo.uploadedAt);
    const key = `${date.getFullYear()}-${date.getMonth()}`;
    grouped.set(key, [...(grouped.get(key) || []), photo]);
  });

  return Array.from(grouped.entries())
    .map(([key, group]) => {
      const [year, month] = key.split('-').map(Number);
      return {
        key,
        title: new Date(year, month).toLocaleDateString('zh-CN', {
          year: 'numeric',
          month: 'long',
        }),
        photos: group.sort(
          (a, b) =>
            new Date(b.takenAt || b.uploadedAt).getTime() -
            new Date(a.takenAt || a.uploadedAt).getTime()
        ),
      };
    })
    .sort((a, b) => b.key.localeCompare(a.key));
}

export default function PhotosPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const childId = searchParams.get('childId');
  const { children, fetchChildren } = useChildStore();

  const [photos, setPhotos] = useState<Photo[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Map<string, string>>(new Map());
  const [viewerPhotos, setViewerPhotos] = useState<Array<{ id: string; url: string; uploadedAt: string; mimeType?: string | null }>>([]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadChildId, setUploadChildId] = useState<string | undefined>(childId || undefined);

  useEffect(() => {
    void fetchChildren();
  }, [fetchChildren]);

  const loadPhotos = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await photoApi.getPhotos({
        childId: childId || undefined,
        q: appliedSearch || undefined,
        page: 1,
        limit: 120,
      });
      const data = Array.isArray(response.data) ? response.data : [];
      setPhotos(data);

      if (data.length > 0) {
        const ids = data.map((photo) => photo.id);
        const [thumbUrls, originalUrls] = await Promise.all([
          photoApi.getPhotoUrlsBatch(ids, 'thumb'),
          photoApi.getPhotoUrlsBatch(ids, 'original'),
        ]);
        setPhotoUrls(thumbUrls);
        setViewerPhotos(
          data.map((photo) => ({
            id: photo.id,
            url: originalUrls.get(photo.id) || '',
            uploadedAt: photo.uploadedAt,
            mimeType: photo.mimeType,
          }))
        );
      } else {
        setPhotoUrls(new Map());
        setViewerPhotos([]);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || '加载照片失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPhotos();
  }, [childId, appliedSearch]);

  const calculateChecksum = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const worker = createChecksumWorker();
      worker.onmessage = (event) => {
        if (event.data.error) reject(new Error(event.data.error));
        else resolve(event.data.checksum);
        worker.terminate();
      };
      worker.onerror = (event) => {
        reject(event);
        worker.terminate();
      };
      worker.postMessage(file);
    });

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    setError(null);
    try {
      const checksum = await calculateChecksum(selectedFile);
      const contentType = getSupportedImageContentType(selectedFile);
      const uploadResponse = await photoApi.requestUpload({
        filename: selectedFile.name,
        contentType,
        fileSize: selectedFile.size,
        checksum,
      });

      if (uploadResponse.duplicate) {
        setError('这张照片已经在相册里了，无需重复上传');
        return;
      }

      await photoApi.uploadToS3(uploadResponse.uploadUrl, selectedFile, contentType);
      await photoApi.completeUpload({
        key: uploadResponse.key,
        checksum,
        contentType,
        childId: uploadChildId,
      });

      setSelectedFile(null);
      const input = document.getElementById('photo-upload-input') as HTMLInputElement | null;
      if (input) input.value = '';
      await loadPhotos();
    } catch (err: any) {
      setError(err.response?.data?.message || '上传失败');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (photoId: string) => {
    if (!confirm('确定要删除这张照片吗？')) return;
    try {
      await photoApi.deletePhoto(photoId);
      setPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
      setPhotoUrls((prev) => {
        const next = new Map(prev);
        next.delete(photoId);
        return next;
      });
      setViewerPhotos((prev) => prev.filter((photo) => photo.id !== photoId));
    } catch (err: any) {
      setError(err.response?.data?.message || '删除失败');
    }
  };

  const handleOpenViewer = (index: number) => {
    setViewerIndex(index);
    setViewerOpen(true);
  };

  const handleViewerDownload = async (photoId: string, url: string) => {
    try {
      const response = await photoApi.getPhotoUrl(photoId, 'resized');
      const link = document.createElement('a');
      link.href = response.url || url;
      const photo = photos.find((item) => item.id === photoId);
      link.download = `media-${photoId}.${photo?.mimeType?.startsWith('video/') ? 'mp4' : 'jpg'}`;
      link.click();
    } catch {
      const link = document.createElement('a');
      link.href = url;
      const photo = photos.find((item) => item.id === photoId);
      link.download = `media-${photoId}.${photo?.mimeType?.startsWith('video/') ? 'mp4' : 'jpg'}`;
      link.click();
    }
  };

  const selectedChild = children.find((child) => child.id === childId);
  const groupedPhotos = useMemo(() => groupPhotosByMonth(photos), [photos]);

  if (loading) return <Loading text="正在整理照片墙..." />;

  return (
    <PageShell
      title={selectedChild ? `${selectedChild.name} 的照片墙` : '家庭照片墙'}
      subtitle="像翻实体相册一样浏览照片：按月份分区，照片以拍立得贴纸的方式铺开。"
      actions={
        <label className="btn-primary flex cursor-pointer items-center gap-2">
          <span className="material-symbols-outlined">add_photo_alternate</span>
          选择照片
          <input
            id="photo-upload-input"
            type="file"
            accept="image/*,video/*"
            className="hidden"
            onChange={handleFileSelect}
          />
        </label>
      }
    >
      <AlbumToolbar>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setAppliedSearch(searchText.trim());
          }}
          className="flex flex-1 flex-col gap-3 sm:flex-row"
        >
          <input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="搜索照片内容、地点或标签"
            className="input flex-1"
          />
          <button type="submit" className="btn-primary">
            搜索
          </button>
          {appliedSearch && (
            <button
              type="button"
              className="btn-outline"
              onClick={() => {
                setSearchText('');
                setAppliedSearch('');
              }}
            >
              清空
            </button>
          )}
        </form>
        {children.length > 0 && (
          <select
            value={childId || ''}
            onChange={(event) =>
              navigate(`/photos${event.target.value ? `?childId=${event.target.value}` : ''}`)
            }
            className="input min-w-44"
          >
            <option value="">全部宝宝</option>
            {children.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        )}
      </AlbumToolbar>

      {selectedFile && (
        <SectionPanel title="准备投放这一张" eyebrow="上传确认">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xl font-bold text-on-surface">{selectedFile.name}</p>
              <p className="mt-1 text-base text-on-surface-variant">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              {children.length > 0 && (
                <select
                  value={uploadChildId || ''}
                  onChange={(event) => setUploadChildId(event.target.value || undefined)}
                  className="input"
                >
                  <option value="">不指定宝宝</option>
                  {children.map((child) => (
                    <option key={child.id} value={child.id}>
                      {child.name}
                    </option>
                  ))}
                </select>
              )}
              <button className="btn-primary" onClick={handleUpload} disabled={uploading}>
                {uploading ? '正在上传...' : '确认投放'}
              </button>
              <button className="btn-outline" onClick={() => setSelectedFile(null)} disabled={uploading}>
                取消
              </button>
            </div>
          </div>
        </SectionPanel>
      )}

      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      {photos.length === 0 ? (
        <EmptyState
          icon="add_photo_alternate"
          title="照片墙还空着"
          description="投放第一张照片后，这里会按时间自动铺成一面温暖的家庭照片墙。"
        />
      ) : (
        <div className="space-y-8">
          {groupedPhotos.map((group) => (
            <SectionPanel key={group.key} title={group.title} eyebrow={`${group.photos.length} 张`}>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {group.photos.map((photo) => {
                  const flatIndex = photos.findIndex((item) => item.id === photo.id);
                  return (
                    <PhotoPrintCard
                      key={photo.id}
                      photo={photo}
                      url={photoUrls.get(photo.id)}
                      onClick={() => handleOpenViewer(flatIndex)}
                      onDelete={() => handleDelete(photo.id)}
                    />
                  );
                })}
              </div>
            </SectionPanel>
          ))}
        </div>
      )}

      {viewerOpen && viewerPhotos.length > 0 && (
        <PhotoViewer
          photos={viewerPhotos}
          initialIndex={viewerIndex}
          onClose={() => setViewerOpen(false)}
          onDelete={handleDelete}
          onDownload={handleViewerDownload}
        />
      )}
    </PageShell>
  );
}
