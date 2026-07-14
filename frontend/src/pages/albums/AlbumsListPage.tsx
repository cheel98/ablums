import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { albumApi } from '@/api/album';
import { photoApi } from '@/api/photo';
import {
  AlbumToolbar,
  Button,
  EmptyState,
  ErrorAlert,
  Input,
  Loading,
  Modal,
  PageShell,
  SectionPanel,
} from '@/components/ui';
import type { Album } from '@/types';

export default function AlbumsListPage() {
  const navigate = useNavigate();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [coverUrls, setCoverUrls] = useState<Map<string, string>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [albumName, setAlbumName] = useState('');
  const [albumDescription, setAlbumDescription] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'size' | 'alpha'>('newest');

  const loadAlbums = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await albumApi.getAlbums({
        page: 1,
        limit: 80,
        includePhotoCount: true,
      });
      const data = response.data || [];
      setAlbums(data);

      const coverPairs = await Promise.all(
        data
          .filter((album) => album.coverPhotoId)
          .map(async (album) => {
            const result = await photoApi.getPhotoUrl(album.coverPhotoId!, 'thumb');
            return [album.id, result.url] as const;
          })
      );
      setCoverUrls(new Map(coverPairs));
    } catch (err: any) {
      setError(err.response?.data?.message || '加载相册失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAlbums();
  }, []);

  const resetCreateForm = () => {
    setAlbumName('');
    setAlbumDescription('');
  };

  const handleCreateAlbum = async () => {
    if (!albumName.trim()) {
      setError('请输入相册名称');
      return;
    }

    setCreating(true);
    setError(null);
    try {
      await albumApi.createAlbum({
        name: albumName.trim(),
        description: albumDescription || undefined,
        isSmart: false,
      });
      resetCreateForm();
      setCreateOpen(false);
      await loadAlbums();
    } catch (err: any) {
      setError(err.response?.data?.message || '创建相册失败');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteAlbum = async (albumId: string) => {
    if (!confirm('确定要删除这个相册吗？照片不会被删除。')) return;
    try {
      await albumApi.deleteAlbum(albumId);
      setAlbums((prev) => prev.filter((album) => album.id !== albumId));
    } catch (err: any) {
      setError(err.response?.data?.message || '删除相册失败');
    }
  };

  const sortedAlbums = useMemo(
    () =>
      albums.slice().sort((a, b) => {
        if (sortBy === 'alpha') return a.name.localeCompare(b.name, 'zh-CN');
        if (sortBy === 'size') return (b.photoCount || 0) - (a.photoCount || 0);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }),
    [albums, sortBy]
  );

  if (loading) return <Loading text="正在整理相册书架..." />;

  return (
    <PageShell
      title="相册书架"
      subtitle="把旅行、生日和日常碎片装订成一本本相册，全部由家人手动整理，简单清楚。"
      actions={
        <button className="btn-primary" onClick={() => setCreateOpen(true)}>
          新建相册
        </button>
      }
    >
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      <AlbumToolbar>
        <div>
          <p className="text-lg font-bold text-on-surface">全部相册</p>
          <p className="text-base text-on-surface-variant">
            共 {albums.length} 本，相册内容由家人手动维护。
          </p>
        </div>
        <select
          value={sortBy}
          onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
          className="input min-w-44"
        >
          <option value="newest">最近创建</option>
          <option value="size">照片最多</option>
          <option value="alpha">按名称</option>
        </select>
      </AlbumToolbar>

      {sortedAlbums.length === 0 ? (
        <EmptyState
          icon="collections_bookmark"
          title="书架上还没有相册"
          description="新建一本相册，把一组照片装订成可以慢慢翻看的故事。"
          action={{ label: '新建相册', onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <SectionPanel title="翻开一本相册" eyebrow={`${sortedAlbums.length} 本`}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {sortedAlbums.map((album, index) => (
              <article
                key={album.id}
                className="group rounded-[24px] bg-[#FFF8EA] p-4 shadow-[0_18px_45px_rgba(62,58,57,0.08)] transition hover:-translate-y-1"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/albums/${album.id}`)}
                  className="block w-full overflow-hidden rounded-[18px] bg-surface-container-high text-left"
                >
                  {coverUrls.get(album.id) ? (
                    <img
                      src={coverUrls.get(album.id)}
                      alt={album.name}
                      className="aspect-[4/5] w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex aspect-[4/5] w-full flex-col items-center justify-center bg-primary-container/65 p-6 text-center">
                      <span className="material-symbols-outlined text-[64px] text-primary-dim">
                        collections_bookmark
                      </span>
                      <p className="mt-4 text-xl font-bold text-on-surface">
                        第 {index + 1} 本
                      </p>
                    </div>
                  )}
                </button>
                <div className="mt-4 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-xl font-bold text-on-surface">{album.name}</p>
                    <p className="mt-1 text-base text-on-surface-variant">
                      {album.photoCount || 0} 张照片
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAlbum(album.id)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-error transition hover:bg-error-container"
                    aria-label="删除相册"
                  >
                    <span className="material-symbols-outlined">delete</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </SectionPanel>
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => {
          setCreateOpen(false);
          resetCreateForm();
        }}
        title="新建相册"
        size="lg"
        footer={
          <>
            <Button
              variant="outline"
              onClick={() => {
                setCreateOpen(false);
                resetCreateForm();
              }}
              disabled={creating}
            >
              取消
            </Button>
            <Button onClick={handleCreateAlbum} disabled={creating}>
              {creating ? '正在创建...' : '创建相册'}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          <div className="rounded-[22px] bg-primary-container/65 p-5">
            <span className="material-symbols-outlined text-4xl text-primary-dim">
              collections_bookmark
            </span>
            <p className="mt-3 text-xl font-bold text-on-surface">手动相册</p>
            <p className="mt-2 text-base leading-7 text-on-surface-variant">
              自己挑选照片，慢慢装订成一本家庭故事。
            </p>
          </div>

          <Input
            label="相册名称"
            value={albumName}
            onChange={(event) => setAlbumName(event.target.value)}
            placeholder="例如：一岁生日、海边旅行"
            maxLength={100}
          />
          <label className="block">
            <span className="mb-2 block text-base font-bold text-on-surface">描述</span>
            <textarea
              value={albumDescription}
              onChange={(event) => setAlbumDescription(event.target.value)}
              placeholder="写一句这本相册的故事"
              className="input min-h-28 w-full resize-none"
              maxLength={500}
            />
          </label>
        </div>
      </Modal>
    </PageShell>
  );
}
