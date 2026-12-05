import React, { useEffect, useState } from 'react';
import {
  ClipboardCopyIcon,
  PencilIcon,
  PlusIcon,
  ShareIcon,
  TrashIcon,
  UsersIcon,
} from '@heroicons/react/outline';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import CreateTeamModal from '@/features/teams/CreateTeamModal';
import { memberLabel } from '@/features/coach-shell/deskPlan';
import {
  buildEmailInviteMailto,
  createTeamEmailInvite,
  deleteTeam,
  listTeamEmailInvites,
  removeTeamMember,
  revokeTeamEmailInvite,
  updateTeam,
  type Team,
  type TeamEmailInvite,
  type TeamMember,
  type TeamMemberRole,
} from '@/services/teamService';

interface CoachAdminProps {
  teams: Team[];
  selectedTeam: Team | null;
  members: TeamMember[];
  membersLoading: boolean;
  loadError: string | null;
  onSelectTeam: (teamId: string) => void;
  onTeamsChanged: (preferredTeamId?: string | null) => Promise<void>;
  onMembersChanged: () => Promise<void>;
}

const CoachAdmin: React.FC<CoachAdminProps> = ({
  teams,
  selectedTeam,
  members,
  membersLoading,
  loadError,
  onSelectTeam,
  onTeamsChanged,
  onMembersChanged,
}) => {
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [removingMemberId, setRemovingMemberId] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMemberRole>('athlete');
  const [inviting, setInviting] = useState(false);
  const [pendingInvites, setPendingInvites] = useState<TeamEmailInvite[]>([]);
  const [invitesLoading, setInvitesLoading] = useState(false);

  useEffect(() => {
    if (!selectedTeam) {
      setPendingInvites([]);
      return;
    }
    let cancelled = false;
    setInvitesLoading(true);
    listTeamEmailInvites(selectedTeam.id)
      .then((invites) => {
        if (!cancelled) setPendingInvites(invites);
      })
      .catch(() => {
        if (!cancelled) setPendingInvites([]);
      })
      .finally(() => {
        if (!cancelled) setInvitesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedTeam?.id]);

  const startEdit = () => {
    if (!selectedTeam) return;
    setEditName(selectedTeam.name);
    setEditDescription(selectedTeam.description ?? '');
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditName(selectedTeam?.name ?? '');
    setEditDescription(selectedTeam?.description ?? '');
  };

  const handleSaveTeam = async () => {
    if (!selectedTeam || !editName.trim()) return;
    setIsUpdating(true);
    try {
      await updateTeam(selectedTeam.id, {
        name: editName.trim(),
        description: editDescription.trim(),
      });
      await onTeamsChanged();
      setIsEditing(false);
      toast.success('Saved');
    } catch (error) {
      console.error('Error updating team:', error);
      toast.error('Could not save');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteTeam = async () => {
    if (!selectedTeam) return;
    if (!window.confirm(`Delete ${selectedTeam.name}?`)) return;
    setIsDeleting(true);
    try {
      await deleteTeam(selectedTeam.id);
      toast.success('Deleted');
      setIsEditing(false);
      await onTeamsChanged();
    } catch (error) {
      console.error('Error deleting team:', error);
      toast.error('Could not delete');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyInviteCode = async () => {
    if (!selectedTeam?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(selectedTeam.inviteCode);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy');
    }
  };

  const handleCopyInviteLink = async () => {
    if (!selectedTeam?.inviteCode) return;
    const link = `${window.location.origin}/#/join/${selectedTeam.inviteCode}`;
    try {
      await navigator.clipboard.writeText(link);
      toast.success('Copied');
    } catch {
      toast.error('Could not copy');
    }
  };

  const handleRemoveMember = async (member: TeamMember) => {
    if (!selectedTeam) return;
    const label = memberLabel(member);
    if (!window.confirm(`Remove ${label}?`)) return;
    setRemovingMemberId(member.id);
    try {
      await removeTeamMember(selectedTeam.id, member.id);
      toast.success('Removed');
      await onMembersChanged();
    } catch (error) {
      console.error('Error removing member:', error);
      toast.error('Could not remove');
    } finally {
      setRemovingMemberId(null);
    }
  };

  const handleEmailInvite = async () => {
    if (!selectedTeam || !inviteEmail.trim()) return;
    setInviting(true);
    try {
      const invite = await createTeamEmailInvite(selectedTeam.id, inviteEmail, inviteRole);
      setPendingInvites((current) => [invite, ...current]);
      setInviteEmail('');
      window.location.href = buildEmailInviteMailto(invite);
      toast.success('Invite ready');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not invite');
    } finally {
      setInviting(false);
    }
  };

  const handleRevokeInvite = async (token: string) => {
    try {
      await revokeTeamEmailInvite(token);
      setPendingInvites((current) => current.filter((invite) => invite.token !== token));
      toast.success('Revoked');
    } catch {
      toast.error('Could not revoke');
    }
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 md:px-8" data-testid="coach-admin">
      <div className="mx-auto flex max-w-3xl flex-col gap-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold text-text-primary">Admin</h2>
          <Button type="button" variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
            <PlusIcon className="h-4 w-4" />
            New team
          </Button>
        </div>

        {loadError && (
          <p className="text-sm text-status-error" role="alert">{loadError}</p>
        )}

        {teams.length === 0 ? (
          <div className="flex flex-col items-start gap-3 py-8">
            <p className="text-sm text-text-secondary">No team</p>
            <Button type="button" variant="primary" size="sm" onClick={() => setShowCreateModal(true)}>
              <PlusIcon className="h-4 w-4" />
              New team
            </Button>
          </div>
        ) : (
          <>
            {teams.length > 1 && (
              <label className="block max-w-xs text-sm text-text-secondary">
                Team
                <select
                  className="mt-1 w-full rounded-lg border border-border bg-bg-primary px-3 py-2 text-sm text-text-primary"
                  value={selectedTeam?.id ?? ''}
                  onChange={(event) => {
                    setIsEditing(false);
                    onSelectTeam(event.target.value);
                  }}
                >
                  {teams.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {selectedTeam && (
              <section className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  {isEditing ? (
                    <div className="min-w-0 flex-1 space-y-3">
                      <input
                        type="text"
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                        placeholder="Name"
                        maxLength={50}
                        aria-label="Team name"
                      />
                      <textarea
                        value={editDescription}
                        onChange={(event) => setEditDescription(event.target.value)}
                        rows={2}
                        className="w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                        placeholder="Description"
                        maxLength={200}
                        aria-label="Team description"
                      />
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          disabled={isUpdating || !editName.trim()}
                          onClick={() => void handleSaveTeam()}
                        >
                          {isUpdating ? 'Saving…' : 'Save'}
                        </Button>
                        <Button type="button" variant="secondary" size="sm" onClick={cancelEdit}>
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl font-semibold text-text-primary">{selectedTeam.name}</h3>
                      {selectedTeam.description ? (
                        <p className="mt-1 text-sm text-text-secondary">{selectedTeam.description}</p>
                      ) : null}
                    </div>
                  )}
                  {!isEditing && (
                    <div className="flex gap-1">
                      <button
                        type="button"
                        className="rounded-lg p-2 text-text-secondary hover:bg-bg-tertiary hover:text-text-primary"
                        title="Edit"
                        aria-label="Edit team"
                        onClick={startEdit}
                      >
                        <PencilIcon className="h-5 w-5" />
                      </button>
                      <button
                        type="button"
                        className="rounded-lg p-2 text-text-secondary hover:bg-error-bg hover:text-error-text disabled:opacity-50"
                        title="Delete"
                        aria-label="Delete team"
                        disabled={isDeleting}
                        onClick={() => void handleDeleteTeam()}
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-end justify-between gap-3 border-t border-border pt-5">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-text-tertiary">Code</p>
                    <p className="mt-1 font-mono text-2xl font-semibold tracking-wider text-text-primary">
                      {selectedTeam.inviteCode}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyInviteCode()}>
                      <ClipboardCopyIcon className="h-4 w-4" />
                      Code
                    </Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => void handleCopyInviteLink()}>
                      <ShareIcon className="h-4 w-4" />
                      Link
                    </Button>
                  </div>
                </div>

                <div className="border-t border-border pt-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-text-tertiary">Email</p>
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="min-w-[12rem] flex-1 text-sm text-text-secondary">
                      Address
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(event) => setInviteEmail(event.target.value)}
                        className="mt-1 w-full rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                        placeholder="name@email.com"
                      />
                    </label>
                    <label className="text-sm text-text-secondary">
                      Role
                      <select
                        className="mt-1 block rounded-lg border border-border bg-bg-secondary px-3 py-2 text-text-primary"
                        value={inviteRole}
                        onChange={(event) => setInviteRole(event.target.value as TeamMemberRole)}
                      >
                        <option value="athlete">Athlete</option>
                        <option value="spectator">Spectator</option>
                      </select>
                    </label>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      disabled={inviting || !inviteEmail.trim()}
                      onClick={() => void handleEmailInvite()}
                    >
                      {inviting ? 'Sending…' : 'Invite'}
                    </Button>
                  </div>
                  {invitesLoading ? (
                    <p className="mt-3 text-sm text-text-tertiary">Loading…</p>
                  ) : pendingInvites.length > 0 ? (
                    <ul className="mt-3 divide-y divide-border">
                      {pendingInvites.map((invite) => (
                        <li key={invite.token} className="flex items-center justify-between gap-3 py-2 text-sm">
                          <div className="min-w-0">
                            <span className="text-text-primary">{invite.email}</span>
                            <span className="ml-2 text-text-tertiary">{invite.role}</span>
                          </div>
                          <button
                            type="button"
                            className="text-text-tertiary hover:text-error-text"
                            onClick={() => void handleRevokeInvite(invite.token)}
                          >
                            Revoke
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </section>
            )}

            <section className="border-t border-border pt-5">
              <h3 className="text-sm font-medium text-text-tertiary">
                Members{membersLoading ? '' : ` · ${members.length}`}
              </h3>

              {membersLoading ? (
                <p className="mt-4 text-sm text-text-tertiary">Loading…</p>
              ) : members.length === 0 ? (
                <div className="mt-4 flex items-center gap-2 text-sm text-text-tertiary">
                  <UsersIcon className="h-4 w-4" />
                  None yet
                </div>
              ) : (
                <ul className="mt-3 divide-y divide-border">
                  {members.map((member) => (
                    <li key={member.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <div className="font-medium text-text-primary">
                          {memberLabel(member)}
                          {member.role === 'spectator' ? (
                            <span className="ml-2 text-xs font-normal text-text-tertiary">spectator</span>
                          ) : null}
                        </div>
                        {member.email ? (
                          <div className="truncate text-sm text-text-secondary">{member.email}</div>
                        ) : null}
                      </div>
                      <button
                        type="button"
                        className="shrink-0 rounded-lg p-2 text-text-tertiary hover:bg-error-bg hover:text-error-text disabled:opacity-50"
                        title="Remove"
                        aria-label={`Remove ${memberLabel(member)} from team`}
                        disabled={removingMemberId === member.id}
                        onClick={() => void handleRemoveMember(member)}
                      >
                        {removingMemberId === member.id ? (
                          <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-error-text border-t-transparent" />
                        ) : (
                          <TrashIcon className="h-5 w-5" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>

      <CreateTeamModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={(team) => {
          void onTeamsChanged(team.id);
        }}
      />
    </div>
  );
};

export default CoachAdmin;
