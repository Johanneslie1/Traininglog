import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockEnsureUser = {
  uid: 'coach-1',
  email: 'coach@example.com',
};

jest.mock('firebase/auth', () => ({
  getAuth: () => ({ currentUser: mockEnsureUser }),
}));

const mockGetDoc = jest.fn();
const mockSetDoc = jest.fn(async () => undefined);
const mockUpdateDoc = jest.fn(async () => undefined);
const mockGetDocs = jest.fn();
const mockDeleteDoc = jest.fn(async () => undefined);

jest.mock('firebase/firestore', () => ({
  collection: jest.fn((...args: unknown[]) => args),
  collectionGroup: jest.fn((...args: unknown[]) => ({ type: 'group', args })),
  doc: jest.fn((...args: unknown[]) => ({ path: args.join('/'), id: args[args.length - 1] })),
  getDoc: (...args: unknown[]) => mockGetDoc(...args),
  getDocs: (...args: unknown[]) => mockGetDocs(...args),
  setDoc: (...args: unknown[]) => mockSetDoc(...args),
  updateDoc: (...args: unknown[]) => mockUpdateDoc(...args),
  deleteDoc: (...args: unknown[]) => mockDeleteDoc(...args),
  query: jest.fn((...args: unknown[]) => args),
  where: jest.fn((...args: unknown[]) => args),
}));

jest.mock('@/services/firebase/config', () => ({
  db: {},
}));

import {
  buildEmailInviteLink,
  createTeamEmailInvite,
  isAthleteMember,
  isSpectatorMember,
} from '@/services/teamService';

describe('team member roles', () => {
  it('treats missing role as athlete', () => {
    expect(isAthleteMember({ status: 'active' })).toBe(true);
    expect(isSpectatorMember({ status: 'active' })).toBe(false);
    expect(isSpectatorMember({ status: 'active', role: 'spectator' })).toBe(true);
    expect(isAthleteMember({ status: 'active', role: 'spectator' })).toBe(false);
  });
});

describe('team email invites', () => {
  beforeEach(() => {
    mockGetDoc.mockReset();
    mockSetDoc.mockReset();
    mockUpdateDoc.mockReset();
    mockGetDocs.mockReset();
    mockSetDoc.mockResolvedValue(undefined);
  });

  it('creates a pending invite for an owned team', async () => {
    mockGetDoc.mockResolvedValue({
      id: 'team-1',
      exists: () => true,
      data: () => ({
        name: 'U19',
        description: '',
        coachId: 'coach-1',
        coachName: 'Coach',
        inviteCode: 'ABC123',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        isActive: true,
      }),
    });

    const invite = await createTeamEmailInvite('team-1', ' Viewer@Email.com ', 'spectator');

    expect(invite.email).toBe('viewer@email.com');
    expect(invite.role).toBe('spectator');
    expect(invite.status).toBe('pending');
    expect(invite.teamId).toBe('team-1');
    expect(mockSetDoc).toHaveBeenCalled();
    expect(buildEmailInviteLink(invite.token)).toContain(`/#/invite/${invite.token}`);
  });
});
