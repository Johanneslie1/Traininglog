import { 
  collection, 
  collectionGroup,
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  updateDoc,
  deleteDoc,
  query, 
  where
} from 'firebase/firestore';
import { db } from '@/services/firebase/config';
import { getAuth } from 'firebase/auth';

export interface Team {
  id: string;
  name: string;
  description: string;
  coachId: string; // Team owner
  coachName: string;
  inviteCode: string; // Unique code for joining
  createdAt: string;
  updatedAt: string;
  isActive: boolean;
}

export interface TeamMember {
  id: string; // userId
  teamId: string;
  userId?: string;
  inviteCode?: string;
  email: string;
  firstName: string;
  lastName: string;
  joinedAt: string;
  status: 'active' | 'inactive';
}

/** Public lookup doc at teamInvites/{inviteCode}. Lets athletes preview a team before joining. */
export interface TeamInvite {
  inviteCode: string;
  teamId: string;
  coachId: string;
  coachName: string;
  teamName: string;
  description: string;
  isActive: boolean;
}

const TEAM_INVITES_COLLECTION = 'teamInvites';

const buildTeamInvite = (team: Team): TeamInvite => ({
  inviteCode: team.inviteCode.toUpperCase(),
  teamId: team.id,
  coachId: team.coachId,
  coachName: team.coachName || '',
  teamName: team.name,
  description: team.description || '',
  isActive: team.isActive !== false,
});

const getCurrentUid = (): string | null => getAuth().currentUser?.uid ?? null;

const resolveTeamMemberUserId = (
  memberDocId: string,
  memberData: Record<string, unknown>
): string => {
  const candidateFields = ['userId', 'uid', 'athleteId', 'id'];

  for (const field of candidateFields) {
    const value = memberData[field];
    if (typeof value === 'string' && value.trim().length > 0) {
      return value.trim();
    }
  }

  return memberDocId;
};

const buildCoachAthleteAccessId = (coachId: string, athleteId: string): string => `${coachId}_${athleteId}`;

/**
 * Team ids the athlete belongs to. Uses the members collection group (userId field) and
 * falls back to coachAthleteAccess for legacy member docs that were written without userId.
 */
const getAthleteMembershipTeamIds = async (athleteId: string): Promise<string[]> => {
  const teamIds = new Set<string>();

  try {
    const membershipsSnapshot = await getDocs(
      query(collectionGroup(db, 'members'), where('userId', '==', athleteId))
    );
    membershipsSnapshot.docs.forEach((memberDoc) => {
      const teamId = memberDoc.ref.parent.parent?.id;
      if (teamId && memberDoc.data().status !== 'inactive') {
        teamIds.add(teamId);
      }
    });
  } catch (error) {
    console.warn('[teamService] Team membership lookup failed, using access fallback', error);
  }

  try {
    const accessSnapshot = await getDocs(
      query(collection(db, 'coachAthleteAccess'), where('athleteId', '==', athleteId))
    );
    accessSnapshot.docs.forEach((accessDoc) => {
      const data = accessDoc.data() as Record<string, unknown>;
      const ids = Array.isArray(data.sharedTeamIds) ? data.sharedTeamIds : [data.teamId];
      ids.forEach((id) => {
        if (typeof id === 'string' && id.length > 0) {
          teamIds.add(id);
        }
      });
    });
  } catch (error) {
    console.warn('[teamService] Could not read coach access fallback for teams', error);
  }

  return Array.from(teamIds);
};

/** Reads the athlete's own member doc and active team. Returns null when the athlete is not an active member. */
const getActiveTeamForAthlete = async (teamId: string, athleteId: string): Promise<Team | null> => {
  const memberRef = doc(db, 'teams', teamId, 'members', athleteId);
  const memberSnap = await getDoc(memberRef);
  if (!memberSnap.exists()) {
    return null;
  }

  const memberData = memberSnap.data() as Record<string, unknown>;
  if (memberData.status === 'inactive') {
    return null;
  }

  if (memberData.userId !== athleteId && getCurrentUid() === athleteId) {
    try {
      await updateDoc(memberRef, { userId: athleteId, updatedAt: new Date().toISOString() });
    } catch (error) {
      console.warn('[teamService] Could not add userId to legacy member doc', { teamId, error });
    }
  }

  const teamSnap = await getDoc(doc(db, 'teams', teamId));
  if (!teamSnap.exists()) {
    return null;
  }

  const team = { id: teamSnap.id, ...teamSnap.data() } as Team;
  return team.isActive ? team : null;
};

const getSharedTeamIdsForAthleteSide = async (
  coachId: string,
  athleteId: string
): Promise<string[]> => {
  const teamIds = await getAthleteMembershipTeamIds(athleteId);
  const teams = await Promise.all(
    teamIds.map((teamId) => getActiveTeamForAthlete(teamId, athleteId).catch(() => null))
  );
  return teams
    .filter((team): team is Team => !!team && team.coachId === coachId)
    .map((team) => team.id);
};

const getSharedTeamIdsForCoachAthlete = async (
  coachId: string,
  athleteId: string
): Promise<string[]> => {
  if (getCurrentUid() !== coachId) {
    return getSharedTeamIdsForAthleteSide(coachId, athleteId);
  }

  const teamsRef = collection(db, 'teams');
  const teamsQuery = query(
    teamsRef,
    where('coachId', '==', coachId),
    where('isActive', '==', true)
  );
  const teamsSnapshot = await getDocs(teamsQuery);

  const sharedTeamIds: string[] = [];

  for (const teamDoc of teamsSnapshot.docs) {
    const memberRef = doc(db, 'teams', teamDoc.id, 'members', athleteId);
    const memberSnapshot = await getDoc(memberRef);

    if (!memberSnapshot.exists()) {
      const membersSnapshot = await getDocs(collection(db, 'teams', teamDoc.id, 'members'));
      const legacyMemberDoc = membersSnapshot.docs.find((snapshot) => {
        const memberData = snapshot.data() as Record<string, unknown>;
        const resolvedUserId = resolveTeamMemberUserId(snapshot.id, memberData);
        return resolvedUserId === athleteId;
      });

      if (!legacyMemberDoc) {
        continue;
      }

      const legacyData = legacyMemberDoc.data() as Record<string, unknown>;

      try {
        await setDoc(
          doc(db, 'teams', teamDoc.id, 'members', athleteId),
          removeUndefinedFields({
            ...legacyData,
            userId: athleteId,
            teamId: typeof legacyData.teamId === 'string' ? legacyData.teamId : teamDoc.id,
            status: typeof legacyData.status === 'string' ? legacyData.status : 'active',
            updatedAt: new Date().toISOString(),
          }),
          { merge: true }
        );
      } catch (error) {
        console.warn('[teamService] Could not normalize legacy team member document ID for athlete access', {
          teamId: teamDoc.id,
          athleteId,
          legacyMemberDocId: legacyMemberDoc.id,
          error,
        });
        continue;
      }

      sharedTeamIds.push(teamDoc.id);
      continue;
    }

    const memberData = memberSnapshot.data();
    if (memberData?.status && memberData.status !== 'active') {
      continue;
    }

    sharedTeamIds.push(teamDoc.id);
  }

  return sharedTeamIds;
};

export const syncCoachAthleteAccess = async (
  coachId: string,
  athleteId: string
): Promise<void> => {
  if (!coachId || !athleteId) {
    return;
  }

  try {
    const sharedTeamIds = await getSharedTeamIdsForCoachAthlete(coachId, athleteId);
    const accessRef = doc(db, 'coachAthleteAccess', buildCoachAthleteAccessId(coachId, athleteId));

    if (sharedTeamIds.length === 0) {
      // Reading a missing access doc is denied by the rules, so treat a failed read as "nothing to delete".
      const existingAccess = await getDoc(accessRef).catch(() => null);
      if (existingAccess?.exists()) {
        await deleteDoc(accessRef);
      }

      console.info('[teamService] syncCoachAthleteAccess: no active shared teams', {
        coachId,
        athleteId
      });
      return;
    }

    await setDoc(
      accessRef,
      removeUndefinedFields({
        coachId,
        athleteId,
        teamId: sharedTeamIds[0],
        sharedTeamIds,
        updatedAt: new Date().toISOString()
      }),
      { merge: true }
    );
  } catch (error) {
    console.error('[teamService] syncCoachAthleteAccess failed', {
      coachId,
      athleteId,
      error
    });
    throw error;
  }
};

export const getTeamMember = async (teamId: string, userId: string): Promise<TeamMember | null> => {
  try {
    const memberRef = doc(db, 'teams', teamId, 'members', userId);
    const memberSnap = await getDoc(memberRef);

    if (memberSnap.exists()) {
      const memberData = memberSnap.data() as Record<string, unknown>;
      const resolvedUserId = resolveTeamMemberUserId(memberSnap.id, memberData);

      return {
        ...(memberData as Omit<TeamMember, 'id'>),
        id: resolvedUserId,
      } as TeamMember;
    }

    // Only the coach may list all members; athletes can only read their own member doc.
    const teamSnap = await getDoc(doc(db, 'teams', teamId)).catch(() => null);
    if (!teamSnap?.exists() || teamSnap.data().coachId !== getCurrentUid()) {
      return null;
    }

    const membersSnapshot = await getDocs(collection(db, 'teams', teamId, 'members'));
    const legacyMember = membersSnapshot.docs.find((snapshot) => {
      const data = snapshot.data() as Record<string, unknown>;
      return resolveTeamMemberUserId(snapshot.id, data) === userId;
    });

    if (!legacyMember) {
      return null;
    }

    const legacyData = legacyMember.data() as Record<string, unknown>;

    return {
      ...(legacyData as Omit<TeamMember, 'id'>),
      id: userId,
    } as TeamMember;
  } catch (error) {
    console.error('[teamService] Error fetching team member:', error);
    throw error;
  }
};

// Ensure user is authenticated
async function ensureAuth() {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user || !user.uid) {
    throw new Error('User must be logged in');
  }
  await new Promise(resolve => setTimeout(resolve, 100));
  if (auth.currentUser !== user) {
    throw new Error('Auth state changed unexpectedly');
  }
  return { uid: user.uid };
}

// Generate a unique 6-character invite code
function generateInviteCode(): string {
  const characters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // Removed similar-looking characters
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += characters.charAt(Math.floor(Math.random() * characters.length));
  }
  return code;
}

// Remove undefined fields from objects
function removeUndefinedFields<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map(removeUndefinedFields) as unknown as T;
  } else if (obj && typeof obj === 'object') {
    const cleaned: any = {};
    Object.entries(obj).forEach(([key, value]) => {
      if (value !== undefined) {
        cleaned[key] = removeUndefinedFields(value);
      }
    });
    return cleaned;
  }
  return obj;
}

/**
 * Create a new team
 */
export const createTeam = async (name: string, description: string): Promise<Team> => {
  try {
    console.log('[teamService] Starting team creation...');
    const user = await ensureAuth();
    const auth = getAuth();
    
    console.log('[teamService] Auth state:', {
      uid: user.uid,
      email: auth.currentUser?.email,
      isAuthenticated: !!auth.currentUser
    });
    
    // Get user's name from Firestore with fallback to auth email
    let coachName = 'Coach';
    try {
      console.log('[teamService] Attempting to fetch user document...');
      const userDoc = await getDoc(doc(db, 'users', user.uid));
      console.log('[teamService] User document exists:', userDoc.exists());
      const userData = userDoc.data();
      if (userData && userData.firstName && userData.lastName) {
        coachName = `${userData.firstName} ${userData.lastName}`;
      } else if (auth.currentUser?.displayName) {
        coachName = auth.currentUser.displayName;
      } else if (auth.currentUser?.email) {
        coachName = auth.currentUser.email.split('@')[0];
      }
    } catch (userError) {
      console.warn('[teamService] Could not fetch user document, using fallback name:', userError);
      // Use auth fallbacks
      if (auth.currentUser?.displayName) {
        coachName = auth.currentUser.displayName;
      } else if (auth.currentUser?.email) {
        coachName = auth.currentUser.email.split('@')[0];
      }
    }
    
    console.log('[teamService] Using coach name:', coachName);
    
    // Generate invite code (6 chars from 32 options = 1B+ combinations, collision extremely unlikely)
    const inviteCode = generateInviteCode();
    console.log('[teamService] Generated invite code:', inviteCode);
    
    const teamRef = doc(collection(db, 'teams'));
    console.log('[teamService] Generated team document reference:', teamRef.id);
    
    const teamData = removeUndefinedFields({
      name: name.trim(),
      description: description.trim(),
      coachId: user.uid,
      coachName,
      inviteCode,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true
    });
    
    console.log('[teamService] Team data to write:', {
      ...teamData,
      teamId: teamRef.id,
      path: teamRef.path
    });
    
    console.log('[teamService] Attempting to write team document...');
    await setDoc(teamRef, teamData);

    const createdTeam: Team = { id: teamRef.id, ...teamData };
    await setDoc(doc(db, TEAM_INVITES_COLLECTION, inviteCode), buildTeamInvite(createdTeam));
    
    console.log('[teamService] Team created successfully:', teamRef.id);
    
    return createdTeam;
  } catch (error) {
    console.error('[teamService] Error creating team:', error);
    if (error instanceof Error) {
      console.error('[teamService] Error details:', {
        name: error.name,
        message: error.message,
        stack: error.stack
      });
    }
    throw error;
  }
};

/**
 * Get all teams coached by the current user
 */
export const getCoachTeams = async (): Promise<Team[]> => {
  try {
    const user = await ensureAuth();
    
    const teamsRef = collection(db, 'teams');
    const q = query(
      teamsRef, 
      where('coachId', '==', user.uid),
      where('isActive', '==', true)
    );
    const snapshot = await getDocs(q);
    
    const teams = snapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    })) as Team[];

    if (!backfilledCoachIds.has(user.uid)) {
      backfilledCoachIds.add(user.uid);
      void ensureTeamInvitesAndMemberIds(teams);
    }

    return teams;
  } catch (error) {
    console.error('[teamService] Error fetching coach teams:', error);
    throw error;
  }
};

const backfilledCoachIds = new Set<string>();

/**
 * One-time coach-side migration: creates missing teamInvites docs and adds userId to
 * member docs written before membership lookups used the members collection group.
 */
export const ensureTeamInvitesAndMemberIds = async (teams: Team[]): Promise<void> => {
  for (const team of teams) {
    try {
      if (team.inviteCode) {
        const inviteRef = doc(db, TEAM_INVITES_COLLECTION, team.inviteCode.toUpperCase());
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists()) {
          await setDoc(inviteRef, buildTeamInvite(team));
        }
      }

      const membersSnapshot = await getDocs(collection(db, 'teams', team.id, 'members'));
      await Promise.all(
        membersSnapshot.docs.map(async (memberDoc) => {
          const data = memberDoc.data() as Record<string, unknown>;
          const resolvedUserId = resolveTeamMemberUserId(memberDoc.id, data);
          const now = new Date().toISOString();

          if (memberDoc.id !== resolvedUserId) {
            const canonicalRef = doc(db, 'teams', team.id, 'members', resolvedUserId);
            const canonicalSnap = await getDoc(canonicalRef);
            if (!canonicalSnap.exists()) {
              await setDoc(
                canonicalRef,
                removeUndefinedFields({
                  ...data,
                  userId: resolvedUserId,
                  teamId: typeof data.teamId === 'string' ? data.teamId : team.id,
                  status: typeof data.status === 'string' ? data.status : 'active',
                  updatedAt: now,
                }),
                { merge: true }
              );
            } else if (canonicalSnap.data()?.userId !== resolvedUserId) {
              await updateDoc(canonicalRef, { userId: resolvedUserId, updatedAt: now });
            }
            return;
          }

          if (data.userId === resolvedUserId) {
            return;
          }

          await updateDoc(memberDoc.ref, {
            userId: resolvedUserId,
            updatedAt: now,
          });
        })
      );
    } catch (error) {
      console.warn('[teamService] Team backfill failed', { teamId: team.id, error });
    }
  }
};

/**
 * Get a team by ID
 */
export const getTeam = async (teamId: string): Promise<Team | null> => {
  try {
    const teamRef = doc(db, 'teams', teamId);
    const teamSnap = await getDoc(teamRef);
    
    if (!teamSnap.exists()) {
      return null;
    }
    
    return {
      id: teamSnap.id,
      ...teamSnap.data()
    } as Team;
  } catch (error) {
    console.error('[teamService] Error fetching team:', error);
    throw error;
  }
};

/**
 * Get a team by invite code
 */
export const getTeamByInviteCode = async (inviteCode: string): Promise<TeamInvite | null> => {
  try {
    const code = inviteCode.trim().toUpperCase();
    if (!code) {
      return null;
    }

    const inviteSnap = await getDoc(doc(db, TEAM_INVITES_COLLECTION, code));
    if (!inviteSnap.exists()) {
      return null;
    }

    const invite = { ...(inviteSnap.data() as Omit<TeamInvite, 'inviteCode'>), inviteCode: code };
    return invite.isActive ? invite : null;
  } catch (error) {
    console.error('[teamService] Error fetching team by invite code:', error);
    throw error;
  }
};

/**
 * Update team information
 */
export const updateTeam = async (
  teamId: string, 
  updates: Partial<Pick<Team, 'name' | 'description'>>
): Promise<void> => {
  try {
    const user = await ensureAuth();
    
    // Verify user owns the team
    const team = await getTeam(teamId);
    if (!team || team.coachId !== user.uid) {
      throw new Error('You can only update teams you own');
    }
    
    const teamRef = doc(db, 'teams', teamId);
    const updateData = removeUndefinedFields({
      ...updates,
      updatedAt: new Date().toISOString()
    });
    
    await updateDoc(teamRef, updateData);

    if (team.inviteCode) {
      await setDoc(
        doc(db, TEAM_INVITES_COLLECTION, team.inviteCode.toUpperCase()),
        buildTeamInvite({ ...team, ...updates }),
        { merge: true }
      );
    }
    
    console.log('[teamService] Team updated successfully');
  } catch (error) {
    console.error('[teamService] Error updating team:', error);
    throw error;
  }
};

/**
 * Delete (deactivate) a team
 */
export const deleteTeam = async (teamId: string): Promise<void> => {
  try {
    const user = await ensureAuth();
    
    // Verify user owns the team
    const team = await getTeam(teamId);
    if (!team || team.coachId !== user.uid) {
      throw new Error('You can only delete teams you own');
    }

    const existingMembers = await getTeamMembers(teamId);
    
    const teamRef = doc(db, 'teams', teamId);
    await updateDoc(teamRef, {
      isActive: false,
      updatedAt: new Date().toISOString()
    });

    if (team.inviteCode) {
      await setDoc(
        doc(db, TEAM_INVITES_COLLECTION, team.inviteCode.toUpperCase()),
        { ...buildTeamInvite(team), isActive: false },
        { merge: true }
      );
    }

    await Promise.all(
      existingMembers.map((member) => syncCoachAthleteAccess(team.coachId, member.id))
    );
    
    console.log('[teamService] Team deactivated successfully');
  } catch (error) {
    console.error('[teamService] Error deleting team:', error);
    throw error;
  }
};

/**
 * Get all members of a team
 */
export const getTeamMembers = async (teamId: string): Promise<TeamMember[]> => {
  try {
    const membersRef = collection(db, 'teams', teamId, 'members');
    const snapshot = await getDocs(membersRef);
    
    return snapshot.docs.map(docSnapshot => {
      const data = docSnapshot.data() as Record<string, unknown>;
      const resolvedUserId = resolveTeamMemberUserId(docSnapshot.id, data);

      return {
        ...(data as Omit<TeamMember, 'id'>),
        id: resolvedUserId,
      } as TeamMember;
    });
  } catch (error) {
    console.error('[teamService] Error fetching team members:', error);
    throw error;
  }
};

/**
 * Add a member to a team
 */
const writeTeamMember = async (
  teamId: string,
  userId: string,
  inviteCode?: string
): Promise<void> => {
  const userDoc = await getDoc(doc(db, 'users', userId));
  if (!userDoc.exists()) {
    throw new Error('User not found');
  }

  const userData = userDoc.data();
  const memberRef = doc(db, 'teams', teamId, 'members', userId);
  const memberData = removeUndefinedFields({
    teamId,
    userId,
    inviteCode,
    email: userData.email || '',
    firstName: userData.firstName || '',
    lastName: userData.lastName || '',
    joinedAt: new Date().toISOString(),
    status: 'active' as const
  });

  await setDoc(memberRef, memberData);
};

/**
 * Add a member to a team (coach only)
 */
export const addTeamMember = async (teamId: string, userId: string): Promise<void> => {
  try {
    const team = await getTeam(teamId);
    if (!team || !team.isActive) {
      throw new Error('Team not found or inactive');
    }

    await writeTeamMember(teamId, userId);
    await syncCoachAthleteAccess(team.coachId, userId);
    
    console.log('[teamService] Team member added successfully');
  } catch (error) {
    console.error('[teamService] Error adding team member:', error);
    throw error;
  }
};

/**
 * Remove a member from a team
 */
export const removeTeamMember = async (teamId: string, userId: string): Promise<void> => {
  try {
    const user = await ensureAuth();
    
    // Verify user owns the team
    const team = await getTeam(teamId);
    if (!team || team.coachId !== user.uid) {
      throw new Error('You can only remove members from teams you own');
    }
    
    const memberRef = doc(db, 'teams', teamId, 'members', userId);
    await deleteDoc(memberRef);
    await syncCoachAthleteAccess(team.coachId, userId);
    
    console.log('[teamService] Team member removed successfully');
  } catch (error) {
    console.error('[teamService] Error removing team member:', error);
    throw error;
  }
};

/**
 * Join a team using an invite code
 */
export interface JoinTeamResult {
  teamId: string;
  alreadyMember: boolean;
}

export const joinTeam = async (inviteCode: string): Promise<JoinTeamResult> => {
  try {
    const user = await ensureAuth();
    
    const invite = await getTeamByInviteCode(inviteCode);
    if (!invite) {
      throw new Error('Invalid invite code');
    }
    
    const memberRef = doc(db, 'teams', invite.teamId, 'members', user.uid);
    const memberSnap = await getDoc(memberRef);
    
    if (memberSnap.exists() && memberSnap.data().status !== 'inactive') {
      await syncCoachAthleteAccess(invite.coachId, user.uid).catch((error) => {
        console.warn('[teamService] Could not refresh coach access for existing member', error);
      });
      return { teamId: invite.teamId, alreadyMember: true };
    }
    
    await writeTeamMember(invite.teamId, user.uid, invite.inviteCode);
    await syncCoachAthleteAccess(invite.coachId, user.uid);
    
    console.log('[teamService] Successfully joined team');
    return { teamId: invite.teamId, alreadyMember: false };
  } catch (error) {
    console.error('[teamService] Error joining team:', error);
    throw error;
  }
};

/**
 * Get teams the current user is a member of (as an athlete)
 */
export const getAthleteTeams = async (): Promise<Team[]> => {
  try {
    const user = await ensureAuth();
    const teamIds = await getAthleteMembershipTeamIds(user.uid);

    const teams = await Promise.all(
      teamIds.map((teamId) =>
        getActiveTeamForAthlete(teamId, user.uid).catch((error) => {
          console.warn('[teamService] Skipping team the athlete cannot read', { teamId, error });
          return null;
        })
      )
    );

    return teams.filter((team): team is Team => team !== null);
  } catch (error) {
    console.error('[teamService] Error fetching athlete teams:', error);
    throw error;
  }
};

/**
 * Leave a team as the currently authenticated athlete
 */
export const leaveTeam = async (teamId: string): Promise<void> => {
  try {
    const user = await ensureAuth();

    const team = await getTeam(teamId);
    if (!team) {
      throw new Error('Team not found');
    }

    const existingMembership = await getTeamMember(teamId, user.uid);
    if (!existingMembership) {
      throw new Error('You are not a member of this team');
    }

    const memberRef = doc(db, 'teams', teamId, 'members', user.uid);
    await deleteDoc(memberRef);
    await syncCoachAthleteAccess(team.coachId, user.uid);

    console.log('[teamService] Athlete left team successfully');
  } catch (error) {
    console.error('[teamService] Error leaving team:', error);
    throw error;
  }
};
