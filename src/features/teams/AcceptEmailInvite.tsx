import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  acceptTeamEmailInvite,
  getTeamEmailInvite,
  type TeamEmailInvite,
} from '@/services/teamService';
import { useSelector } from 'react-redux';
import type { RootState } from '@/store/store';

const AcceptEmailInvite: React.FC = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);
  const [invite, setInvite] = useState<TeamEmailInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    getTeamEmailInvite(token)
      .then((found) => {
        if (!cancelled) setInvite(found);
      })
      .catch(() => {
        if (!cancelled) setInvite(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleAccept = async () => {
    if (!token) return;
    setAccepting(true);
    try {
      const result = await acceptTeamEmailInvite(token);
      toast.success(result.alreadyMember ? 'Already on the team' : 'Joined');
      navigate(result.role === 'spectator' ? '/settings' : '/teams?tab=teams');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not accept');
    } finally {
      setAccepting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-bg-primary text-text-secondary">
        Loading…
      </div>
    );
  }

  if (!invite || invite.status !== 'pending') {
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-3 bg-bg-primary p-6 text-text-primary">
        <h1 className="text-xl font-semibold">Invite unavailable</h1>
        <Link to="/" className="text-accent-primary">
          Home
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center gap-4 bg-bg-primary p-6 text-text-primary">
      <h1 className="text-xl font-semibold">{invite.teamName}</h1>
      <p className="text-sm text-text-secondary">
        {invite.role === 'spectator' ? 'View-only invite' : 'Athlete invite'} · {invite.email}
      </p>

      {!isAuthenticated ? (
        <div className="flex flex-col gap-2">
          <Link
            to="/login"
            state={{ from: `/invite/${token}` }}
            className="rounded-lg bg-accent-primary px-4 py-2.5 text-center font-medium text-text-on-accent"
          >
            Sign in
          </Link>
          <Link
            to="/register"
            state={{ from: `/invite/${token}` }}
            className="rounded-lg border border-border px-4 py-2.5 text-center font-medium"
          >
            Create account
          </Link>
        </div>
      ) : (
        <button
          type="button"
          disabled={accepting}
          onClick={() => void handleAccept()}
          className="rounded-lg bg-accent-primary px-4 py-2.5 font-medium text-text-on-accent disabled:opacity-50"
        >
          {accepting ? 'Joining…' : 'Accept'}
        </button>
      )}
    </div>
  );
};

export default AcceptEmailInvite;
