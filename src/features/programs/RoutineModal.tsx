import React, { useState } from 'react';

interface RoutineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { name: string }) => void;
}

const RoutineModal: React.FC<RoutineModalProps> = ({ isOpen, onClose, onSave }) => {
  const [name, setName] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({ name });
    setName('');
  };

  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-overlay-scrim z-50">
      <form onSubmit={handleSubmit} className="bg-bg-secondary p-6 rounded-lg w-full max-w-sm shadow-lg">
        <h2 className="text-xl font-bold mb-4 text-text-primary">Add Routine</h2>
        <input
          className="w-full mb-4 px-3 py-2 rounded bg-bg-primary text-text-primary border border-border"
          placeholder="Routine Name"
          value={name}
          onChange={e => setName(e.target.value)}
          required
        />
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 bg-bg-tertiary text-text-primary rounded-lg">Cancel</button>
          <button type="submit" className="px-4 py-2 bg-info text-text-inverse rounded-lg">Add</button>
        </div>
      </form>
    </div>
  );
};

export default RoutineModal;
