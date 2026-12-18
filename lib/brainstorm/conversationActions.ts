import {
  createEmptyMuseSession,
  createInitialBrainstormState,
  type MuseSession,
  type MuseSkillId,
} from "./types";

export function setAnswerAccepted(
  session: MuseSession,
  messageId: string,
  accepted: boolean
): MuseSession {
  const ids = session.acceptedAnswerIds.filter((id) => id !== messageId);
  return {
    ...session,
    acceptedAnswerIds: accepted ? [...ids, messageId] : ids,
    updatedAt: new Date().toISOString(),
  };
}

export function createSessionForSkill(
  source: MuseSession,
  skill: MuseSkillId
): MuseSession {
  const session = createEmptyMuseSession();
  return { ...session, model: source.model, skill, brainstorm: createInitialBrainstormState(skill), researchData: source.researchData };
}
