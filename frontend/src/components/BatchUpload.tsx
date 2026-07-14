import { useCallback, useEffect, useRef, useState } from 'react';
import { UploadZone } from './UploadZone';
import { Badge, Button, Card, Progress } from './ui';

export interface UploadFile {
  file: File;
  id: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  progress: number;
  error?: string;
}

export interface BatchUploadProps {
  onUpload: (file: File, onProgress: (progress: number) => void) => Promise<void>;
  onComplete?: (files: UploadFile[]) => void;
  maxFiles?: number;
  maxSize?: number;
  autoStart?: boolean;
}

const statusLabel = {
  pending: '等待投放',
  uploading: '正在保存',
  success: '已放入相册',
  error: '保存失败',
};

export function BatchUpload({
  onUpload,
  onComplete,
  maxFiles = 50,
  maxSize = 10 * 1024 * 1024,
  autoStart = false,
}: BatchUploadProps) {
  const [uploadFiles, setUploadFiles] = useState<UploadFile[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const uploadRunningRef = useRef(false);

  const handleFilesSelected = useCallback((files: File[]) => {
    const newFiles = files.map((file) => ({
      file,
      id: `${file.name}-${file.size}-${Date.now()}-${Math.random()}`,
      status: 'pending' as const,
      progress: 0,
    }));

    setUploadFiles((prev) => [...prev, ...newFiles]);
  }, []);

  const handleUpload = useCallback(async () => {
    if (uploadRunningRef.current) return;
    uploadRunningRef.current = true;
    setIsUploading(true);

    for (const uploadFile of uploadFiles) {
      if (uploadFile.status !== 'pending') continue;

      setUploadFiles((prev) =>
        prev.map((file) =>
          file.id === uploadFile.id ? { ...file, status: 'uploading' } : file
        )
      );

      try {
        await onUpload(uploadFile.file, (progress) => {
          setUploadFiles((prev) =>
            prev.map((file) =>
              file.id === uploadFile.id ? { ...file, progress } : file
            )
          );
        });

        setUploadFiles((prev) =>
          prev.map((file) =>
            file.id === uploadFile.id
              ? { ...file, status: 'success', progress: 100 }
              : file
          )
        );
      } catch (error) {
        setUploadFiles((prev) =>
          prev.map((file) =>
            file.id === uploadFile.id
              ? {
                  ...file,
                  status: 'error',
                  error: error instanceof Error ? error.message : '上传失败',
                }
              : file
          )
        );
      }
    }

    uploadRunningRef.current = false;
    setIsUploading(false);
    setUploadFiles((prev) => {
      onComplete?.(prev);
      return prev;
    });
  }, [uploadFiles, onUpload, onComplete]);

  useEffect(() => {
    if (autoStart && !isUploading && uploadFiles.some((file) => file.status === 'pending')) {
      void handleUpload();
    }
  }, [autoStart, handleUpload, isUploading, uploadFiles]);

  const handleRemove = (id: string) => {
    setUploadFiles((prev) => prev.filter((file) => file.id !== id));
  };

  const pendingCount = uploadFiles.filter((file) => file.status === 'pending').length;
  const successCount = uploadFiles.filter((file) => file.status === 'success').length;
  const errorCount = uploadFiles.filter((file) => file.status === 'error').length;

  return (
    <div className="space-y-6">
      {uploadFiles.length === 0 && (
        <UploadZone
          onFilesSelected={handleFilesSelected}
          multiple
          maxFiles={maxFiles}
          maxSize={maxSize}
        />
      )}

      {uploadFiles.length > 0 && (
        <Card className="p-5 sm:p-6">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-2xl font-bold text-on-surface">投放队列</h3>
              <p className="mt-2 text-base text-on-surface-variant">
                共 {uploadFiles.length} 个文件，成功 {successCount}，失败 {errorCount}，等待 {pendingCount}
              </p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              {!isUploading && pendingCount > 0 && (
                <Button onClick={handleUpload}>开始投放</Button>
              )}
              {!isUploading && (
                <Button variant="outline" onClick={() => setUploadFiles([])}>
                  清空队列
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-96 space-y-4 overflow-y-auto pr-1">
            {uploadFiles.map((uploadFile) => (
              <div
                key={uploadFile.id}
                className="flex flex-col gap-4 rounded-[24px] border border-outline-variant/45 bg-background/70 p-4 sm:flex-row sm:items-center"
              >
                <div className="h-20 w-20 flex-shrink-0 overflow-hidden rounded-2xl bg-surface-container-high">
                  {uploadFile.file.type.startsWith('video/') ? (
                    <video
                      src={URL.createObjectURL(uploadFile.file)}
                      className="h-full w-full object-cover"
                      muted
                    />
                  ) : (
                    <img
                      src={URL.createObjectURL(uploadFile.file)}
                      alt={uploadFile.file.name}
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="mb-2 flex flex-wrap items-center gap-2">
                    <p className="truncate text-base font-bold text-on-surface">
                      {uploadFile.file.name}
                    </p>
                    <Badge
                      variant={
                        uploadFile.status === 'success'
                          ? 'success'
                          : uploadFile.status === 'error'
                          ? 'danger'
                          : uploadFile.status === 'uploading'
                          ? 'primary'
                          : 'warning'
                      }
                      size="sm"
                    >
                      {statusLabel[uploadFile.status]}
                    </Badge>
                  </div>
                  <p className="text-base text-on-surface-variant">
                    {(uploadFile.file.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  {uploadFile.status === 'uploading' && (
                    <div className="mt-3">
                      <Progress value={uploadFile.progress} size="md" />
                    </div>
                  )}
                  {uploadFile.error && (
                    <p className="mt-2 text-base font-semibold text-error">
                      {uploadFile.error}
                    </p>
                  )}
                </div>

                {uploadFile.status === 'pending' && !isUploading && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemove(uploadFile.id)}
                    className="self-end sm:self-auto"
                    aria-label={`移除 ${uploadFile.file.name}`}
                  >
                    <span className="material-symbols-outlined">close</span>
                  </Button>
                )}
              </div>
            ))}
          </div>

          {!isUploading && uploadFiles.length < maxFiles && (
            <div className="mt-5 border-t border-outline-variant/50 pt-5">
              <UploadZone
                onFilesSelected={handleFilesSelected}
                multiple
                maxFiles={maxFiles - uploadFiles.length}
                maxSize={maxSize}
                className="p-6"
              />
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
