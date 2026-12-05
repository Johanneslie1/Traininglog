import React, { useState } from 'react';
import { XIcon } from '@heroicons/react/outline';
import { createTeam, type Team } from '@/services/teamService';
import toast from 'react-hot-toast';
import AppOverlay from '@/components/ui/AppOverlay';

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (team: Team) => void;
}

const CreateTeamModal: React.FC<CreateTeamModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Name required');
      return;
    }

    setIsCreating(true);

    try {
      const team = await createTeam(name, description);
      toast.success('Created');
      setName('');
      setDescription('');
      onSuccess(team);
      onClose();
    } catch (error) {
      console.error('Error creating team:', error);
      toast.error(error instanceof Error ? error.message : 'Could not create team');
    } finally {
      setIsCreating(false);
    }
  };

  if (!isOpen) return null;

  return (
    <AppOverlay
      isOpen={isOpen}
      onClose={onClose}
      className="z-50 flex items-center justify-center p-4"
      ariaLabel="Create team"
    >
      <div
        className="w-full max-w-md rounded-lg border border-border bg-bg-secondary shadow-2xl"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold text-text-primary">New team</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-text-tertiary hover:text-text-primary"
            aria-label="Close"
          >
            <XIcon className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <div>
            <label htmlFor="teamName" className="mb-1.5 block text-sm text-text-secondary">
              Name
            </label>
            <input
              type="text"
              id="teamName"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2.5 text-text-primary placeholder-text-muted focus:border-transparent focus:outline-none focus:ring-2 focus:ring-accent-primary"
              placeholder="U19"
              maxLength={50}
              required
              autoFocus
            />
          </div>

          <div>
            <label htmlFor="teamDescription" className="mb-1.5 block text-sm text-text-secondary">
              Description
            </label>
            <textarea
              id="teamDescription"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              className="w-full rounded-lg border border-border bg-bg-tertiary px-3 py-2.5 text-text-primary placeholder-text-muted focus:border-transparent focus:outline-none focus:ring-2 focus:ring-accent-primary"
              maxLength={200}
            />
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg bg-bg-tertiary px-4 py-2.5 font-medium text-text-primary hover:bg-bg-quaternary"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating || !name.trim()}
              className="flex flex-1 items-center justify-center rounded-lg bg-accent-primary px-4 py-2.5 font-medium text-text-on-accent hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isCreating ? 'Creating…' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </AppOverlay>
  );
};

export default CreateTeamModal;
