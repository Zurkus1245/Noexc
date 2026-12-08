// Port: coaching reads a client's usual training time (survey data) without importing survey, which depends on
// coaching for AccessPolicy (bound in survey, like CLIENT_ACTIVITY_READER in plans).
export const CLIENT_TRAINING_TIME_READER = Symbol('CLIENT_TRAINING_TIME_READER');

export interface ClientTrainingTimeReader {
  // HH:MM in the client's zone, or null while the client has not set one.
  trainingTimeOf(clientId: string): Promise<string | null>;
}
