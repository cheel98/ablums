import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { photoApi } from '@/api/photo';
import { BatchUpload, type UploadFile } from '@/components/BatchUpload';
import { ActionTile, PageShell, SectionPanel } from '@/components/ui';
import { getSupportedImageContentType } from '@/lib/validation';
import { useChildStore } from '@/stores/child.store';

const createChecksumWorker = () =>
  new Worker(new URL('../workers/checksum.worker.ts', import.meta.url), {
    type: 'module',
  });

export default function BatchUploadPage() {
  const navigate = useNavigate();
  const { children } = useChildStore();
  const [selectedChildId, setSelectedChildId] = useState<string | undefined>();
  const [uploadStatus, setUploadStatus] = useState({
    total: 0,
    success: 0,
    failed: 0,
  });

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

  const handleUpload = async (
    file: File,
    onProgress: (progress: number) => void
  ) => {
    const checksum = await calculateChecksum(file);
    const contentType = getSupportedImageContentType(file);
    const uploadResponse = await photoApi.requestUpload({
      filename: file.name,
      contentType,
      fileSize: file.size,
      checksum,
    });

    if (uploadResponse.duplicate) {
      throw new Error('这张照片已经在相册里了，无需重复上传');
    }

    onProgress(30);
    await photoApi.uploadToS3(uploadResponse.uploadUrl, file, contentType);
    onProgress(72);
    await photoApi.completeUpload({
      key: uploadResponse.key,
      checksum,
      contentType,
      childId: selectedChildId,
    });
    onProgress(100);
  };

  const handleUploadComplete = (files: UploadFile[]) => {
    setUploadStatus({
      total: files.length,
      success: files.filter((file) => file.status === 'success').length,
      failed: files.filter((file) => file.status === 'error').length,
    });
  };

  return (
    <PageShell
      title="投放照片"
      subtitle="把手机或电脑里的照片直接拖进来。我们只保留清晰的进度和必要的选择，家人也能轻松使用。"
      actions={
        <button className="btn-outline" onClick={() => navigate('/photos')}>
          去照片墙
        </button>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <SectionPanel
          title="照片投放区"
          eyebrow="拖拽或点击"
          className="min-h-[560px]"
        >
          {children.length > 0 && (
            <div className="mb-5 flex flex-col gap-3 rounded-[22px] bg-background/70 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-lg font-bold text-on-surface">这批照片属于谁？</p>
                <p className="mt-1 text-base text-on-surface-variant">
                  也可以先不选，稍后再整理。
                </p>
              </div>
              <select
                className="input min-w-52"
                value={selectedChildId || ''}
                onChange={(event) => setSelectedChildId(event.target.value || undefined)}
              >
                <option value="">先放进全家相册</option>
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <BatchUpload
            onUpload={handleUpload}
            onComplete={handleUploadComplete}
            maxFiles={50}
            maxSize={500 * 1024 * 1024}
            autoStart
          />
        </SectionPanel>

        <div className="space-y-5">
          <SectionPanel title="三步完成" eyebrow="流程">
            <div className="space-y-4">
              {[
                ['photo_library', '选照片', '一次最多 50 张，适合从手机批量导出后投放。'],
                ['cloud_done', '自动保存', '上传时会计算校验值，重复照片会被提醒。'],
                ['collections_bookmark', '回相册看', '保存成功后可以在照片墙和相册里继续整理。'],
              ].map(([icon, title, desc], index) => (
                <div key={title} className="flex gap-4 rounded-[22px] bg-background/75 p-4">
                  <span className="material-symbols-outlined flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-secondary text-white">
                    {icon}
                  </span>
                  <div>
                    <p className="text-lg font-bold text-on-surface">
                      {index + 1}. {title}
                    </p>
                    <p className="mt-1 text-base leading-7 text-on-surface-variant">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </SectionPanel>

          {uploadStatus.total > 0 && (
            <SectionPanel title="这次投放结果" eyebrow="完成情况">
              <div className="grid grid-cols-3 gap-3">
                {[
                  ['总数', uploadStatus.total],
                  ['成功', uploadStatus.success],
                  ['失败', uploadStatus.failed],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-[20px] bg-background/75 p-4 text-center">
                    <p className="text-3xl font-bold text-on-surface">{value}</p>
                    <p className="mt-1 text-base text-on-surface-variant">{label}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ActionTile
                  title="查看照片墙"
                  icon="photo_library"
                  tone="primary"
                  onClick={() => navigate('/photos')}
                />
                <ActionTile
                  title="继续投放"
                  icon="add_photo_alternate"
                  onClick={() => setUploadStatus({ total: 0, success: 0, failed: 0 })}
                />
              </div>
            </SectionPanel>
          )}

          <SectionPanel title="安心提示" eyebrow="给家人">
            <p className="text-base leading-8 text-on-surface-variant">
              上传过程中不要关闭页面。照片保存完成后，家庭成员会在照片墙里看到新的回忆。
            </p>
          </SectionPanel>
        </div>
      </div>
    </PageShell>
  );
}
