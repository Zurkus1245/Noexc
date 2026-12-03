import type { CoachSpecialization, CoachSpecializationView } from '@noexcuse/contracts';
import type { MessageKey } from '../../../shared/i18n';

// Label of each coach direction; the codes are the contract's, the text is the i18n section stage4:coach-profile.
export const SPECIALIZATION_LABEL: Record<CoachSpecialization, MessageKey> = {
  strength: 'coachProfile.spec.strength',
  weight_loss: 'coachProfile.spec.weight_loss',
  muscle_gain: 'coachProfile.spec.muscle_gain',
  rehab: 'coachProfile.spec.rehab',
  functional: 'coachProfile.spec.functional',
  nutrition: 'coachProfile.spec.nutrition',
};

// A direction added by a newer server has no label here, so it is left out instead of shown as a code.
export const knownSpecializations = (values: readonly CoachSpecializationView[]): CoachSpecialization[] =>
  values.filter((value) => value !== 'unknown');
