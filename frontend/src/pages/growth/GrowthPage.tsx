import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { GrowthChart } from '@/components/growth/GrowthChart';
import { GrowthRecordForm } from '@/components/growth/GrowthRecordForm';
import { GrowthRecordList } from '@/components/growth/GrowthRecordList';
import { downloadGrowthReport } from '@/components/reports/GrowthReportGenerator';
import { ActionTile, AlbumToolbar, Button, Loading, PageShell, SectionPanel } from '@/components/ui';
import { useChildStore } from '@/stores/child.store';
import { useGrowthStore } from '@/stores/growth.store';
import type { CreateGrowthRecordRequest, GrowthRecord } from '@/types';

type MeasurementType = 'height' | 'weight' | 'headCirc';

const measurementOptions: Array<{
  key: MeasurementType;
  label: string;
  unit: string;
  icon: string;
}> = [
  { key: 'height', label: '身高', unit: 'cm', icon: 'straighten' },
  { key: 'weight', label: '体重', unit: 'kg', icon: 'monitor_weight' },
  { key: 'headCirc', label: '头围', unit: 'cm', icon: 'face' },
];

export default function GrowthPage() {
  const navigate = useNavigate();
  const { childId } = useParams<{ childId: string }>();
  const { records, isLoading, fetchRecords, createRecord, updateRecord, deleteRecord } =
    useGrowthStore();
  const { children, fetchChildren } = useChildStore();
  const [measurementType, setMeasurementType] = useState<MeasurementType>('height');
  const [dateRange, setDateRange] = useState<'1m' | '3m' | '6m' | '1y' | 'all'>('all');
  const [showForm, setShowForm] = useState(false);
  const [editingRecord, setEditingRecord] = useState<GrowthRecord | null>(null);

  useEffect(() => {
    void fetchChildren();
  }, [fetchChildren]);

  useEffect(() => {
    if (childId) void fetchRecords(childId);
  }, [childId, fetchRecords]);

  useEffect(() => {
    if (!childId && children.length > 0) {
      navigate(`/growth/${children[0].id}`, { replace: true });
    }
  }, [childId, children, navigate]);

  const currentChild = useMemo(
    () => children.find((child) => child.id === childId),
    [children, childId]
  );

  const filteredRecords = useMemo(
    () =>
      records.filter((record) => {
        const value = record[measurementType];
        return value !== null && value !== undefined;
      }),
    [records, measurementType]
  );

  const latestRecord = records
    .slice()
    .sort((a, b) => new Date(b.recordDate).getTime() - new Date(a.recordDate).getTime())[0];

  const handleSubmit = async (data: CreateGrowthRecordRequest) => {
    try {
      if (editingRecord) {
        await updateRecord(editingRecord.id, data);
        setEditingRecord(null);
      } else {
        await createRecord(data);
      }
      setShowForm(false);
    } catch (error) {
      console.error('Failed to save record:', error);
      alert('保存失败，请重试');
    }
  };

  const handleEdit = (record: GrowthRecord) => {
    setEditingRecord(record);
    setShowForm(true);
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingRecord(null);
  };

  if (!childId) return <Loading text="正在打开成长记录..." />;
  if (isLoading || !currentChild) return <Loading text="正在读取成长曲线..." />;

  return (
    <PageShell
      title={`${currentChild.name} 的成长手账`}
      subtitle="用更大的控件记录身高、体重和头围，把数字变成一页页能看懂的成长记录。"
      actions={
        <button
          className="btn-primary"
          onClick={() => {
            setEditingRecord(null);
            setShowForm((value) => !value);
          }}
        >
          {showForm ? '收起表单' : '添加记录'}
        </button>
      }
    >
      <AlbumToolbar>
        <div className="grid w-full gap-3 sm:grid-cols-3 lg:w-auto">
          {measurementOptions.map((option) => (
            <button
              key={option.key}
              type="button"
              onClick={() => setMeasurementType(option.key)}
              className={`flex min-h-[62px] items-center justify-center gap-2 rounded-[20px] px-5 text-base font-bold transition ${
                measurementType === option.key
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest text-on-surface-variant'
              }`}
            >
              <span className="material-symbols-outlined">{option.icon}</span>
              {option.label}
            </button>
          ))}
        </div>
        <select
          value={dateRange}
          onChange={(event) => setDateRange(event.target.value as typeof dateRange)}
          className="input min-w-44"
        >
          <option value="1m">最近 1 个月</option>
          <option value="3m">最近 3 个月</option>
          <option value="6m">最近 6 个月</option>
          <option value="1y">最近 1 年</option>
          <option value="all">全部数据</option>
        </select>
      </AlbumToolbar>

      <div className="grid gap-6 lg:grid-cols-[1.25fr_0.75fr]">
        <SectionPanel title="成长曲线" eyebrow="可视化记录">
          <GrowthChart
            records={filteredRecords}
            measurementType={measurementType}
            child={currentChild}
            childId={childId}
            dateRange={dateRange}
            showWHOCurves
          />
        </SectionPanel>

        <div className="space-y-5">
          <SectionPanel title="最近一次记录" eyebrow="卡片">
            <div className="grid gap-3">
              {measurementOptions.map((option) => {
                const value = latestRecord?.[option.key];
                return (
                  <div key={option.key} className="rounded-[22px] bg-background/75 p-4">
                    <p className="text-base text-on-surface-variant">{option.label}</p>
                    <p className="mt-1 text-3xl font-bold text-on-surface">
                      {value ?? '--'} <span className="text-lg text-on-surface-variant">{option.unit}</span>
                    </p>
                  </div>
                );
              })}
            </div>
          </SectionPanel>

          <ActionTile
            title="导出成长报告"
            description="生成一份可以分享给家人的 PDF"
            icon="picture_as_pdf"
            tone="secondary"
            onClick={async () => {
              try {
                await downloadGrowthReport(
                  {
                    name: currentChild.name,
                    birthDate: currentChild.birthDate || new Date().toISOString(),
                    gender: currentChild.gender || undefined,
                  },
                  records,
                  []
                );
              } catch (error) {
                console.error('PDF export failed:', error);
                alert('导出 PDF 失败，请重试');
              }
            }}
          />
        </div>
      </div>

      {showForm && (
        <SectionPanel title={editingRecord ? '编辑记录' : '添加新记录'} eyebrow="填写数据">
          <GrowthRecordForm
            childId={childId}
            onSubmit={handleSubmit}
            onCancel={handleCancel}
            initialData={
              editingRecord
                ? {
                    recordDate: editingRecord.recordDate,
                    height: editingRecord.height ?? undefined,
                    weight: editingRecord.weight ?? undefined,
                    headCirc: editingRecord.headCirc ?? undefined,
                    notes: editingRecord.notes ?? undefined,
                  }
                : undefined
            }
          />
        </SectionPanel>
      )}

      <SectionPanel title="历史记录" eyebrow={`${records.length} 条`}>
        <GrowthRecordList
          records={records
            .slice()
            .sort(
              (a, b) =>
                new Date(b.recordDate).getTime() - new Date(a.recordDate).getTime()
            )}
          onEdit={handleEdit}
          onDelete={async (recordId) => {
            try {
              await deleteRecord(recordId);
            } catch (error) {
              console.error('Failed to delete record:', error);
              alert('删除失败，请重试');
            }
          }}
        />
      </SectionPanel>

      <div className="flex justify-start">
        <Button variant="outline" onClick={() => navigate('/children')}>
          回宝宝档案
        </Button>
      </div>
    </PageShell>
  );
}
