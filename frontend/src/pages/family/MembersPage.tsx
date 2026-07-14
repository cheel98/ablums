import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { familyInvitationsApi, familyMembersApi } from '@/lib/family-api';
import { useAuthStore } from '@/stores/auth.store';
import {
  ActionTile,
  Button,
  ErrorAlert,
  Input,
  Loading,
  Modal,
  PageShell,
  SectionPanel,
} from '@/components/ui';
import type { FamilyInvitation, FamilyMember, FamilyRole } from '@/types';

const ROLE_LABELS: Record<FamilyRole, string> = {
  OWNER: '创建者',
  ADMIN: '管理员',
  MEMBER: '贡献者',
  VIEWER: '查看者',
};

const ROLE_HELP: Record<FamilyRole, string> = {
  OWNER: '拥有家庭空间的完整权限。',
  ADMIN: '可以邀请家人、整理相册和管理内容。',
  MEMBER: '可以上传照片和补充故事。',
  VIEWER: '可以查看家庭相册。',
};

export default function MembersPage() {
  const { user } = useAuthStore();
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invitations, setInvitations] = useState<FamilyInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<FamilyRole>('MEMBER');
  const [inviteLink, setInviteLink] = useState<string | null>(null);

  const currentUserRole = members.find((member) => member.userId === user?.id)?.role;
  const canManage = currentUserRole === 'OWNER' || currentUserRole === 'ADMIN';
  const activeInvitations = invitations.filter((invitation) => !invitation.usedAt);

  const loadData = async () => {
    if (!user?.familyId) {
      setError('还没有找到家庭空间，请先创建或加入家庭。');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const [membersData, invitationsData] = await Promise.all([
        familyMembersApi.getMembers(user.familyId),
        familyInvitationsApi.getInvitations(user.familyId),
      ]);
      setMembers(membersData);
      setInvitations(invitationsData);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '加载家庭成员失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [user?.familyId]);

  const handleCreateInvitation = async (event: FormEvent) => {
    event.preventDefault();
    if (!user?.familyId) return;
    if (inviteEmail.trim() && !inviteEmail.includes('@')) {
      setError('请输入有效的电子邮箱地址');
      return;
    }

    try {
      const invitation = await familyInvitationsApi.createInvitation(user.familyId, {
        email: inviteEmail.trim() || undefined,
        role: inviteRole,
      });
      setInviteLink(`${window.location.origin}/invite?token=${invitation.token}`);
      setInviteEmail('');
      setInviteRole('MEMBER');
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '创建邀请失败');
    }
  };

  const handleRevokeInvitation = async (invitationId: string) => {
    if (!user?.familyId) return;
    if (!confirm('确定要撤销这个邀请吗？')) return;
    try {
      await familyInvitationsApi.revokeInvitation(user.familyId, invitationId);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '撤销邀请失败');
    }
  };

  const handleUpdateRole = async (memberId: string, role: FamilyRole) => {
    if (!user?.familyId) return;
    try {
      await familyMembersApi.updateMemberRole(user.familyId, memberId, { role });
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '更新角色失败');
    }
  };

  const handleRemoveMember = async (memberId: string, memberName: string) => {
    if (!user?.familyId) return;
    if (!confirm(`确定要移除 ${memberName} 吗？`)) return;
    try {
      await familyMembersApi.removeMember(user.familyId, memberId);
      await loadData();
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || '移除成员失败');
    }
  };

  if (loading) return <Loading text="正在整理家庭通讯录..." />;

  return (
    <PageShell
      title="家庭通讯录"
      subtitle="把参与记录宝宝成长的人放在同一个温暖空间里，权限清楚，操作也更好点。"
      actions={
        canManage ? (
          <button className="btn-primary" onClick={() => setInviteOpen(true)}>
            邀请家人
          </button>
        ) : undefined
      }
    >
      {error && <ErrorAlert message={error} onDismiss={() => setError(null)} />}

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <SectionPanel title="家人名册" eyebrow={`${members.length} 位成员`}>
          <div className="grid gap-4 md:grid-cols-2">
            {members.map((member) => {
              const isCurrentUser = member.userId === user?.id;
              const displayName = member.user.displayName || member.user.email;
              return (
                <article key={member.id} className="rounded-[24px] bg-background/75 p-5">
                  <div className="flex items-start gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-[22px] bg-primary-container text-2xl font-bold text-primary-dim">
                      {member.user.avatarUrl ? (
                        <img src={member.user.avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                      ) : (
                        displayName[0].toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-xl font-bold text-on-surface">{displayName}</h3>
                        {isCurrentUser && (
                          <span className="rounded-xl bg-secondary-container px-3 py-1 text-sm font-bold text-secondary-dim">
                            我
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-base text-on-surface-variant">
                        {member.user.email}
                      </p>
                      <p className="mt-3 text-base leading-7 text-on-surface-variant">
                        {ROLE_HELP[member.role]}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                    {canManage && !isCurrentUser && member.role !== 'OWNER' ? (
                      <select
                        value={member.role}
                        onChange={(event) =>
                          handleUpdateRole(member.id, event.target.value as FamilyRole)
                        }
                        className="input flex-1"
                      >
                        <option value="ADMIN">管理员</option>
                        <option value="MEMBER">贡献者</option>
                        <option value="VIEWER">查看者</option>
                      </select>
                    ) : (
                      <div className="flex min-h-[52px] flex-1 items-center rounded-[18px] bg-surface-container-lowest px-4 text-base font-bold text-on-surface">
                        {ROLE_LABELS[member.role]}
                      </div>
                    )}
                    {canManage && !isCurrentUser && member.role !== 'OWNER' && (
                      <Button
                        variant="outline"
                        onClick={() => handleRemoveMember(member.id, displayName)}
                      >
                        移除
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </SectionPanel>

        <div className="space-y-6">
          {canManage && (
            <ActionTile
              title="邀请一位家人"
              description="生成链接后发给对方加入家庭空间"
              icon="person_add"
              tone="primary"
              onClick={() => setInviteOpen(true)}
            />
          )}

          <SectionPanel title="待加入邀请" eyebrow={`${activeInvitations.length} 条`}>
            {activeInvitations.length > 0 ? (
              <div className="space-y-4">
                {activeInvitations.map((invitation) => (
                  <div key={invitation.id} className="rounded-[22px] bg-background/75 p-4">
                    <p className="text-lg font-bold text-on-surface">
                      {invitation.email || '邀请链接'}
                    </p>
                    <p className="mt-1 text-base text-on-surface-variant">
                      角色：{ROLE_LABELS[invitation.role]}
                    </p>
                    {canManage && (
                      <button
                        type="button"
                        className="mt-3 text-base font-bold text-error"
                        onClick={() => handleRevokeInvitation(invitation.id)}
                      >
                        撤销邀请
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-[22px] bg-background/75 p-5 text-base text-on-surface-variant">
                当前没有等待加入的邀请。
              </p>
            )}
          </SectionPanel>

          <SectionPanel title="权限说明" eyebrow="安心协作">
            <div className="space-y-3">
              {Object.entries(ROLE_HELP).map(([role, help]) => (
                <div key={role} className="rounded-[18px] bg-background/75 p-4">
                  <p className="text-base font-bold text-on-surface">
                    {ROLE_LABELS[role as FamilyRole]}
                  </p>
                  <p className="mt-1 text-base text-on-surface-variant">{help}</p>
                </div>
              ))}
            </div>
          </SectionPanel>
        </div>
      </div>

      <Modal
        isOpen={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setInviteLink(null);
        }}
        title="邀请家人"
        footer={
          inviteLink ? undefined : (
            <>
              <Button variant="outline" onClick={() => setInviteOpen(false)}>
                取消
              </Button>
              <Button onClick={handleCreateInvitation}>生成邀请</Button>
            </>
          )
        }
      >
        {inviteLink ? (
          <div className="space-y-5">
            <p className="text-base leading-7 text-on-surface-variant">
              邀请链接已生成，可以发给家人加入家庭相册。
            </p>
            <div className="break-all rounded-[20px] bg-background/75 p-4 text-base font-bold text-on-surface">
              {inviteLink}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button onClick={() => navigator.clipboard.writeText(inviteLink)}>
                复制链接
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setInviteOpen(false);
                  setInviteLink(null);
                }}
              >
                关闭
              </Button>
            </div>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleCreateInvitation}>
            <Input
              label="电子邮箱（可选）"
              type="email"
              value={inviteEmail}
              onChange={(event) => setInviteEmail(event.target.value)}
              placeholder="family@example.com"
            />
            <label className="block">
              <span className="mb-2 block text-base font-bold text-on-surface">角色</span>
              <select
                className="input w-full"
                value={inviteRole}
                onChange={(event) => setInviteRole(event.target.value as FamilyRole)}
              >
                <option value="MEMBER">贡献者</option>
                <option value="ADMIN">管理员</option>
                <option value="VIEWER">查看者</option>
              </select>
            </label>
          </form>
        )}
      </Modal>
    </PageShell>
  );
}
