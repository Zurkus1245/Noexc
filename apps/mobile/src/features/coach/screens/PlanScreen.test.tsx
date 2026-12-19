import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { CLIENT_ID, CREATED_AT, problem, renderWithApi, signInTestSession, stubFetch } from '../../../shared/test/api-harness';
import { PlanScreen } from './PlanScreen';

jest.mock('expo-localization', () => ({
  getLocales: () => [{ languageCode: 'en' }],
  getCalendars: () => [{ timeZone: 'Europe/Berlin' }],
}));

jest.mock('expo-crypto', () => ({ randomUUID: () => IDEMPOTENCY_KEY }));

const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ clientId: '22222222-2222-4222-8222-222222222222' }),
  useRouter: () => ({ back: jest.fn(), push: mockPush }),
}));

const IDEMPOTENCY_KEY = '77777777-7777-4777-8777-777777777777';
const BLOCK_KEY = '33333333-3333-4333-8333-333333333333';
const WORKOUT_KEY = '44444444-4444-4444-8444-444444444444';
const EXERCISE_KEY = '55555555-5555-4555-8555-555555555555';
const PLAN_VERSION = 3;
const PLAN_PATH = `/v1/coach/clients/${CLIENT_ID}/plan`;
const VERSION_CONFLICT_MESSAGE = 'The plan was changed meanwhile. Reload it and try again.';
const SAVE_LABEL = 'Save plan';
const BLOCK_TITLE_LABEL = 'Block title';

// Save enables once the edit reaches the form state, so a press is only sent after that settles.
const editBlockTitle = async (title: string) => {
  fireEvent.changeText(screen.getByLabelText(BLOCK_TITLE_LABEL), title);
  await waitFor(() => expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeEnabled());
};

const plan = (version: number, blockTitle = 'Base') => ({
  linkId: '11111111-1111-4111-8111-111111111111',
  clientId: CLIENT_ID,
  version,
  updatedAt: CREATED_AT,
  content: {
    blocks: [
      {
        key: BLOCK_KEY,
        title: blockTitle,
        workouts: [
          {
            key: WORKOUT_KEY,
            title: 'Squat day',
            exercises: [
              { key: EXERCISE_KEY, name: 'Squat', sets: 3, repsMin: 5, repsMax: 5, weightKg: 100, restSec: 120, note: null },
            ],
          },
        ],
      },
    ],
  },
});

describe('PlanScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    signInTestSession();
  });

  it('saves with baseVersion equal to the loaded version', async () => {
    const requests = stubFetch((request) =>
      request.method === 'PUT' ? { body: plan(PLAN_VERSION + 1) } : { body: plan(PLAN_VERSION) },
    );
    await renderWithApi(<PlanScreen />);

    await screen.findByText('Version 3');
    await editBlockTitle('Base 2');
    fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));

    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    const put = requests.find((request) => request.method === 'PUT');
    expect(put?.path).toBe(PLAN_PATH);
    expect(put?.body).toMatchObject({ baseVersion: PLAN_VERSION });
    expect(put?.idempotencyKey).toBe(IDEMPOTENCY_KEY);
  });

  it('keeps Save disabled while the form is unchanged', async () => {
    stubFetch(() => ({ body: plan(PLAN_VERSION) }));
    await renderWithApi(<PlanScreen />);

    await screen.findByText('Version 3');
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();
  });

  it('shows the saved version, disables Save and offers assignment after a successful save', async () => {
    stubFetch((request) =>
      request.method === 'PUT' ? { body: plan(PLAN_VERSION + 1, 'Base 2') } : { body: plan(PLAN_VERSION) },
    );
    await renderWithApi(<PlanScreen />);

    await screen.findByText('Version 3');
    await editBlockTitle('Base 2');
    fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));

    expect(await screen.findByText('Saved · version 4')).toBeTruthy();
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();

    fireEvent.press(screen.getByRole('button', { name: 'Assign to calendar' }));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/clients/[clientId]/calendar',
      params: { clientId: CLIENT_ID },
    });
  });

  it('shows the check-fields banner and no request when validation fails', async () => {
    const requests = stubFetch(() => ({ body: plan(PLAN_VERSION) }));
    await renderWithApi(<PlanScreen />);

    await screen.findByText('Version 3');
    await editBlockTitle('   ');
    fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));

    expect(await screen.findByText('Check highlighted fields')).toBeTruthy();
    expect(requests.some((request) => request.method === 'PUT')).toBe(false);
  });

  // The other device saved version 4 while this screen still edits version 3.
  const conflictOnFirstSave = () => {
    let conflicted = false;
    return stubFetch((request) => {
      if (request.method !== 'PUT') return { body: conflicted ? plan(PLAN_VERSION + 1, 'Theirs') : plan(PLAN_VERSION) };
      if (conflicted) return { body: plan(PLAN_VERSION + 2, 'Mine') };
      conflicted = true;
      return { status: 409, body: problem(409, 'VERSION_CONFLICT') };
    });
  };

  const saveIntoConflict = async () => {
    await renderWithApi(<PlanScreen />);
    await screen.findByText('Version 3');
    await editBlockTitle('Mine');
    fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));
    expect(await screen.findByText('There is a newer version')).toBeTruthy();
  };

  it('keeps the draft on a conflict, shows what changed and saves over it only when asked', async () => {
    const requests = conflictOnFirstSave();
    await saveIntoConflict();

    expect(screen.getByLabelText(BLOCK_TITLE_LABEL).props.value).toBe('Mine');
    expect(screen.getByText('Changed: Theirs')).toBeTruthy();
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();
    expect(requests.filter((request) => request.method === 'PUT')).toHaveLength(1);

    fireEvent.press(screen.getByRole('button', { name: 'Save my version' }));

    expect(await screen.findByText('Saved · version 5')).toBeTruthy();
    const puts = requests.filter((request) => request.method === 'PUT');
    expect(puts[1]?.body).toMatchObject({ baseVersion: PLAN_VERSION + 1, content: { blocks: [{ title: 'Mine' }] } });
    expect(screen.queryByText('There is a newer version')).toBeNull();
  });

  it('takes the newer version when the coach drops the draft', async () => {
    const requests = conflictOnFirstSave();
    await saveIntoConflict();

    fireEvent.press(screen.getByRole('button', { name: 'Take version 4' }));

    await waitFor(() => expect(screen.getByLabelText(BLOCK_TITLE_LABEL).props.value).toBe('Theirs'));
    expect(screen.queryByText('There is a newer version')).toBeNull();
    expect(requests.filter((request) => request.method === 'PUT')).toHaveLength(1);
  });

  it('offers to reload when the newer version could not be loaded after the conflict', async () => {
    let conflicted = false;
    stubFetch((request) => {
      if (request.method === 'PUT') {
        conflicted = true;
        return { status: 409, body: problem(409, 'VERSION_CONFLICT') };
      }
      if (conflicted) throw new TypeError('Network request failed');
      return { body: plan(PLAN_VERSION) };
    });
    await renderWithApi(<PlanScreen />);
    await screen.findByText('Version 3');
    await editBlockTitle('Mine');
    fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));

    expect(await screen.findByText(VERSION_CONFLICT_MESSAGE)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Reload plan' })).toBeTruthy();
    expect(screen.getByLabelText(BLOCK_TITLE_LABEL).props.value).toBe('Mine');
  });

  it('keeps unsaved edits when a background refetch fails or brings a newer version', async () => {
    let answer: 'base' | 'offline' | 'newer' | 'same-as-draft' = 'base';
    stubFetch(() => {
      if (answer === 'offline') throw new TypeError('Network request failed');
      if (answer === 'newer') return { body: plan(PLAN_VERSION + 1, 'Theirs') };
      return { body: answer === 'base' ? plan(PLAN_VERSION) : plan(PLAN_VERSION + 2, 'Mine') };
    });
    const { queryClient } = await renderWithApi(<PlanScreen />);
    await screen.findByText('Version 3');
    await editBlockTitle('Mine');

    answer = 'offline';
    await act(() => queryClient.refetchQueries());
    expect(screen.getByLabelText(BLOCK_TITLE_LABEL).props.value).toBe('Mine');

    answer = 'newer';
    await act(() => queryClient.refetchQueries());
    expect(await screen.findByText('There is a newer version')).toBeTruthy();
    expect(screen.getByLabelText(BLOCK_TITLE_LABEL).props.value).toBe('Mine');

    // Our own save whose answer was lost: the same content under a newer number is not a conflict.
    answer = 'same-as-draft';
    await act(() => queryClient.refetchQueries());
    await waitFor(() => expect(screen.queryByText('There is a newer version')).toBeNull());
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();
  });

  it('closes the plan when the server refuses it, even with a plan already loaded', async () => {
    let unlinked = false;
    stubFetch(() => (unlinked ? { status: 404, body: problem(404, 'NOT_FOUND') } : { body: plan(PLAN_VERSION) }));
    const { queryClient } = await renderWithApi(<PlanScreen />);
    await screen.findByText('Version 3');

    unlinked = true;
    await act(() => queryClient.refetchQueries());
    await waitFor(() => expect(screen.queryByText('Version 3')).toBeNull());
  });

  const turn = (label: string, actionName: 'increment' | 'decrement') =>
    fireEvent(screen.getByLabelText(label), 'accessibilityAction', { nativeEvent: { actionName } });

  // The sheet lies over the card that has the same labels.
  const topmost = <T,>(found: readonly T[]): T => {
    const last = found.at(-1);
    if (last === undefined) throw new Error('Nothing found');
    return last;
  };

  const openPlan = async () => {
    const requests = stubFetch((request) =>
      request.method === 'PUT' ? { body: plan(PLAN_VERSION + 1) } : { body: plan(PLAN_VERSION) },
    );
    await renderWithApi(<PlanScreen />);
    await screen.findByText('Version 3');
    return requests;
  };

  const savedExercises = async (requests: Awaited<ReturnType<typeof openPlan>>) => {
    await waitFor(() => expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeEnabled());
    await fireEvent.press(screen.getByRole('button', { name: SAVE_LABEL }));
    await waitFor(() => expect(requests.some((request) => request.method === 'PUT')).toBe(true));
    const body = requests.find((request) => request.method === 'PUT')?.body as ReturnType<typeof plan>;
    return body.content.blocks[0]?.workouts[0]?.exercises;
  };

  it('changes sets, reps and weight on the wheels and keeps a rest saved earlier', async () => {
    const requests = await openPlan();
    await fireEvent.press(screen.getByRole('button', { name: 'Squat: 3 × 5 · 100 kg. Change' }));
    await turn('sets', 'increment');
    await turn('reps', 'decrement');
    await turn('kg', 'increment');
    await fireEvent.press(screen.getByRole('button', { name: 'Done' }));

    expect(screen.getByText('4 × 4 · 102.5 kg')).toBeTruthy();
    expect(await savedExercises(requests)).toEqual([expect.objectContaining({ sets: 4, repsMin: 4, repsMax: 4, weightKg: 102.5, restSec: 120 })]);
  });

  it('leaves the exercise as it was when the wheels are cancelled', async () => {
    await openPlan();
    await fireEvent.press(screen.getByRole('button', { name: /Squat: 3 × 5/ }));
    await turn('sets', 'increment');
    await fireEvent.press(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.getByText('3 × 5 · 100 kg')).toBeTruthy();
    expect(screen.getByRole('button', { name: SAVE_LABEL })).toBeDisabled();
  });

  it('adds a named exercise with a reps range from the wheels', async () => {
    const requests = await openPlan();
    await fireEvent.press(screen.getByRole('button', { name: 'Add exercise' }));
    const add = () => topmost(screen.getAllByRole('button', { name: 'Add exercise' }));
    expect(add()).toBeDisabled();
    await fireEvent.changeText(topmost(screen.getAllByLabelText('Exercise name')), 'Bench press');
    await turn('Reps max', 'decrement');
    await fireEvent.press(add());

    expect(await savedExercises(requests)).toEqual([
      expect.objectContaining({ name: 'Squat' }),
      expect.objectContaining({ name: 'Bench press', sets: 3, repsMin: 8, repsMax: 11, weightKg: null, restSec: null }),
    ]);
  });

  it('counts a timed exercise in seconds, five at a time', async () => {
    await openPlan();
    await fireEvent.press(screen.getByRole('button', { name: 'Add exercise' }));
    await fireEvent.changeText(topmost(screen.getAllByLabelText('Exercise name')), 'Планка, сек');
    await turn('sec', 'increment');
    await turn('sec', 'increment');

    // From 8 through its neighbours on the 5-second grid: 10, then 15; the upper 12 is now below and drops out.
    expect(screen.getByText('3 × 15 sec')).toBeTruthy();
  });
});
