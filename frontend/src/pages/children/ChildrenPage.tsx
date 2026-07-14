import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { timelineApi } from '@/api/timeline';
import { useChildStore } from '@/stores/child.store';
import {
  ActionTile,
  Button,
  EmptyState,
  ErrorAlert,
  Input,
  Loading,
  Modal,
  PageShell,
  SectionPanel,
} from '@/components/ui';
import type { Milestone } from '@/types';

type Gender = 'male' | 'female' | 'other';

function ageText(birthDate?: string | null) {
  if (!birthDate) return '生日待补充';
  const birth = new Date(birthDate);
  const now = new Date();
  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    now.getMonth() -
    birth.getMonth();
  if (months >= 12) return `${Math.floor(months / 12)} 岁 ${months % 12} 个月`;
  return `${Math.max(months, 0)} 个月`;
}

function daysAlive(birthDate?: string | null) {
  if (!birthDate) return 0;
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(birthDate).getTime()) / 86400000)
  );
}

export default function ChildrenPage() {
  const navigate = useNavigate();
  const {
    children,
    fetchChildren,
    isLoading,
    error,
    clearError,
    createChild,
    updateChild,
    deleteChild,
  } = useChildStore();

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [formName, setFormName] = useState('');
  const [formBirthDate, setFormBirthDate] = useState('');
  const [formGender, setFormGender] = useState<Gender>('other');

  useEffect(() => {
    void fetchChildren();
  }, [fetchChildren]);

  const childrenArray = Array.isArray(children) ? children : [];
  const selectedChild = childrenArray[selectedIndex];

  useEffect(() => {
    if (!selectedChild) {
      setMilestones([]);
      return;
    }

    timelineApi
      .getMilestones({ childId: selectedChild.id, limit: 6 })
      .then((response) => setMilestones(response.data || []))
      .catch(() => setMilestones([]));
  }, [selectedChild]);

  const resetForm = () => {
    setFormName('');
    setFormBirthDate('');
    setFormGender('other');
  };

  const openEdit = () => {
    if (!selectedChild) return;
    setFormName(selectedChild.name);
    setFormBirthDate(
      selectedChild.birthDate ? new Date(selectedChild.birthDate).toISOString().slice(0, 10) : ''
    );
    setFormGender((selectedChild.gender as Gender) || 'other');
    setEditOpen(true);
  };

  const handleCreate = async (event: FormEvent) => {
    event.preventDefault();
    if (!formName.trim()) return;
    await createChild({
      name: formName.trim(),
      birthDate: formBirthDate ? new Date(formBirthDate).toISOString() : undefined,
      gender: formGender,
    });
    resetForm();
    setCreateOpen(false);
  };

  const handleEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedChild || !formName.trim()) return;
    await updateChild(selectedChild.id, {
      name: formName.trim(),
      birthDate: formBirthDate ? new Date(formBirthDate).toISOString() : undefined,
      gender: formGender,
    });
    setEditOpen(false);
  };

  const handleDelete = async () => {
    if (!selectedChild) return;
    if (!confirm(`确定要删除 ${selectedChild.name} 的档案吗？照片不会被删除。`)) return;
    await deleteChild(selectedChild.id);
    setSelectedIndex(0);
  };

  if (isLoading) return <Loading text="正在整理宝宝档案..." />;

  return (
    <PageShell
      title="宝宝档案"
      subtitle="像翻档案册一样查看每个宝宝的生日、成长天数和最近的里程碑。"
      actions={
        <button
          className="btn-primary"
          onClick={() => {
            resetForm();
            setCreateOpen(true);
          }}
        >
          新增宝宝
        </button>
      }
    >
      {error && <ErrorAlert message={error} onDismiss={clearError} />}

      {childrenArray.length === 0 ? (
        <EmptyState
          icon="child_care"
          title="还没有宝宝档案"
          description="先添加第一个宝宝，后续照片、时光轴和成长记录都可以围绕档案整理。"
          action={{ label: '添加宝宝档案', onClick: () => setCreateOpen(true) }}
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[0.75fr_1.25fr]">
          <SectionPanel title="宝宝卡片" eyebrow="选择档案">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
              {childrenArray.map((child, index) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedIndex(index)}
                  className={`flex min-h-[110px] items-center gap-4 rounded-[24px] p-4 text-left transition ${
                    index === selectedIndex
                      ? 'bg-primary text-on-primary shadow-soft'
                      : 'bg-background/75 text-on-surface hover:bg-primary-container/45'
                  }`}
                >
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-surface-container-lowest/70 text-2xl font-bold">
                    {child.avatar ? (
                      <img src={child.avatar} alt={child.name} className="h-full w-full object-cover" />
                    ) : (
                      child.name[0]
                    )}
                  </span>
                  <span>
                    <span className="block text-xl font-bold">{child.name}</span>
                    <span className="mt-1 block text-base opacity-80">{ageText(child.birthDate)}</span>
                  </span>
                </button>
              ))}
            </div>
          </SectionPanel>

          <div className="space-y-6">
            <SectionPanel
              title={selectedChild?.name || '宝宝档案'}
              eyebrow="档案页"
              action={
                <div className="flex gap-2">
                  <Button variant="outline" onClick={openEdit}>编辑</Button>
                  <Button variant="ghost" onClick={handleDelete}>删除</Button>
                </div>
              }
            >
              <div className="grid gap-5 sm:grid-cols-3">
                {[
                  ['年龄', ageText(selectedChild?.birthDate), 'cake'],
                  ['成长天数', `${daysAlive(selectedChild?.birthDate)} 天`, 'sunny'],
                  ['里程碑', `${milestones.length} 条`, 'flag'],
                ].map(([label, value, icon]) => (
                  <div key={label} className="rounded-[22px] bg-background/75 p-5">
                    <span className="material-symbols-outlined text-3xl text-secondary">{icon}</span>
                    <p className="mt-4 text-base text-on-surface-variant">{label}</p>
                    <p className="mt-1 text-2xl font-bold text-on-surface">{value}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <ActionTile
                  title="查看成长记录"
                  description="身高、体重和头围"
                  icon="monitoring"
                  onClick={() => navigate('/growth')}
                />
                <ActionTile
                  title="看专属照片"
                  description="筛选这个宝宝的照片墙"
                  icon="photo_library"
                  tone="secondary"
                  onClick={() => navigate(`/photos?childId=${selectedChild?.id}`)}
                />
              </div>
            </SectionPanel>

            <SectionPanel title="最近的成长故事" eyebrow="里程碑">
              {milestones.length > 0 ? (
                <div className="space-y-4">
                  {milestones.slice(0, 5).map((milestone) => (
                    <div key={milestone.id} className="rounded-[22px] bg-background/75 p-4">
                      <p className="text-lg font-bold text-on-surface">{milestone.title}</p>
                      <p className="mt-1 text-base text-on-surface-variant">
                        {new Date(milestone.eventDate).toLocaleDateString('zh-CN')}
                      </p>
                      {milestone.description && (
                        <p className="mt-3 text-base leading-7 text-on-surface-variant">
                          {milestone.description}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <ActionTile
                  title="写第一条成长故事"
                  description="去时光轴记录第一次、生日或旅行"
                  icon="edit_note"
                  tone="primary"
                  onClick={() => navigate('/timeline')}
                />
              )}
            </SectionPanel>
          </div>
        </div>
      )}

      <Modal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        title="新增宝宝档案"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>取消</Button>
            <Button onClick={handleCreate}>保存档案</Button>
          </>
        }
      >
        <ChildForm
          name={formName}
          birthDate={formBirthDate}
          gender={formGender}
          onNameChange={setFormName}
          onBirthDateChange={setFormBirthDate}
          onGenderChange={setFormGender}
          onSubmit={handleCreate}
        />
      </Modal>

      <Modal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        title="编辑宝宝档案"
        footer={
          <>
            <Button variant="outline" onClick={() => setEditOpen(false)}>取消</Button>
            <Button onClick={handleEdit}>保存修改</Button>
          </>
        }
      >
        <ChildForm
          name={formName}
          birthDate={formBirthDate}
          gender={formGender}
          onNameChange={setFormName}
          onBirthDateChange={setFormBirthDate}
          onGenderChange={setFormGender}
          onSubmit={handleEdit}
        />
      </Modal>
    </PageShell>
  );
}

interface ChildFormProps {
  name: string;
  birthDate: string;
  gender: Gender;
  onNameChange: (value: string) => void;
  onBirthDateChange: (value: string) => void;
  onGenderChange: (value: Gender) => void;
  onSubmit: (event: FormEvent) => void;
}

function ChildForm({
  name,
  birthDate,
  gender,
  onNameChange,
  onBirthDateChange,
  onGenderChange,
  onSubmit,
}: ChildFormProps) {
  return (
    <form className="space-y-4" onSubmit={onSubmit}>
      <Input
        label="姓名"
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder="输入宝宝姓名"
        required
      />
      <Input
        label="出生日期"
        type="date"
        value={birthDate}
        onChange={(event) => onBirthDateChange(event.target.value)}
      />
      <label className="block">
        <span className="mb-2 block text-base font-bold text-on-surface">性别</span>
        <select
          className="input w-full"
          value={gender}
          onChange={(event) => onGenderChange(event.target.value as Gender)}
        >
          <option value="male">男孩</option>
          <option value="female">女孩</option>
          <option value="other">其他 / 暂不指定</option>
        </select>
      </label>
    </form>
  );
}
