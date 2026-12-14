import type { CaseKind, CoachSpecializationView, ConsentType, Role } from "@noexcuse/contracts";

// Russian labels of contract codes; an unknown code is shown as it is.
export const ROLE_LABELS: Record<Role, string> = { coach: "Тренер", client: "Клиент" };

export const APPROVAL_LABELS: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобрен",
  rejected: "Отклонён",
};

export const APPROVAL_FILTER_LABELS: Record<string, string> = {
  pending: "На проверке",
  approved: "Одобренные",
  rejected: "Отклонённые",
};

export const CONSENT_LABELS: Record<ConsentType, string> = {
  tos: "Условия",
  health_data: "Данные о здоровье",
  coach_access: "Доступ тренера",
  marketing: "Рассылки",
  adult: "18+",
};

export const SPECIALIZATION_LABELS: Record<Exclude<CoachSpecializationView, "unknown">, string> = {
  strength: "Сила",
  weight_loss: "Похудение",
  muscle_gain: "Набор массы",
  rehab: "Реабилитация",
  functional: "Функциональный тренинг",
  nutrition: "Питание",
};

// docs/metrics.md
export const EVENT_LABELS: Record<string, string> = {
  invite_created: "Создано приглашений",
  invite_redeemed: "Принято приглашений",
  first_set_logged: "Первый подход",
  first_workout_completed: "Первая завершённая тренировка",
};

export const AUDIT_LABELS: Record<string, string> = {
  sign_in: "Вход в панель",
  coach_approved: "Заявка одобрена",
  coach_rejected: "Заявка отклонена",
  users_searched: "Поиск пользователей",
  user_viewed: "Открыта карточка",
  user_blocked: "Заблокирован",
  user_unblocked: "Разблокирован",
  case_created: "Создано обращение",
  case_updated: "Изменено обращение",
  backup_codes_regenerated: "Новые резервные коды",
  session_ended: "Завершён вход",
  operator_reset: "Сброс оператора",
};

export const CASE_KIND_LABELS: Record<CaseKind, string> = {
  complaint: "Жалобы",
  subject_request: "Запросы по 152-ФЗ",
  incident: "Утечки данных",
};

export const CASE_STATUS_LABELS: Record<string, string> = {
  open: "Новое",
  in_progress: "В работе",
  closed: "Закрыто",
};

export const REQUEST_TYPE_LABELS: Record<string, string> = {
  access: "Доступ к данным",
  rectify: "Исправление",
  withdraw_consent: "Отзыв согласия",
  delete: "Удаление",
  other: "Другое",
};

export const labelOf = (labels: Record<string, string>, code: string): string =>
  labels[code] ?? code;

const dateTimeFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeStyle: "short",
});
export const formatDateTime = (iso: string): string => dateTimeFormat.format(new Date(iso));

const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" });
export const formatDate = (iso: string): string => dateFormat.format(new Date(iso));
