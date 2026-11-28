import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ startAttempt: vi.fn(), submitAttempt: vi.fn() }));
vi.mock('@/lib/learn/exam-actions', () => mocks);

import ExamForm from './ExamForm';

const QUESTIONS = [
  { qid: 'q1', prompt: 'First prompt?', options: ['One A', 'One B', 'One C'] },
  { qid: 'q2', prompt: 'Second prompt?', scenario: 'A shop in Monroe.', options: ['Two A', 'Two B'] },
  { qid: 'q3', prompt: 'Third prompt?', options: ['Three A', 'Three B', 'Three C', 'Three D'] },
];

const props = {
  courseSlug: 'fixture',
  course: { title: 'Fixture Course', level: 'Beginner' as const },
  lessonLinks: { 'Lesson A': '/learn/fixture/a', 'Lesson B': '/learn/fixture/b' },
};

beforeEach(() => {
  mocks.startAttempt.mockResolvedValue({ attemptId: 'att-1', questions: QUESTIONS });
});

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});

async function startExam() {
  const user = userEvent.setup();
  render(<ExamForm {...props} />);
  await user.click(screen.getByRole('button', { name: 'Start the exam' }));
  await screen.findByText('Question 1 of 3');
  return user;
}

async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('radio', { name: 'One B' }));
  await user.click(screen.getByRole('button', { name: 'Next question' }));
  await user.click(screen.getByRole('radio', { name: 'Two A' }));
  await user.click(screen.getByRole('button', { name: 'Next question' }));
  await user.click(screen.getByRole('radio', { name: 'Three D' }));
}

describe('ExamForm', () => {
  it('starts an attempt and shows one question at a time with progress', async () => {
    await startExam();
    expect(mocks.startAttempt).toHaveBeenCalledWith('fixture');
    expect(screen.getByRole('group', { name: /First prompt\?/ })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(screen.queryByText('Second prompt?')).toBeNull();
  });

  it('requires an answer before moving on', async () => {
    const user = await startExam();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    expect(screen.getByText('Choose an answer to continue.')).toBeTruthy();
    expect(screen.getByText('Question 1 of 3')).toBeTruthy();

    await user.click(screen.getByRole('radio', { name: 'One B' }));
    expect(screen.queryByText('Choose an answer to continue.')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    expect(screen.getByText('Question 2 of 3')).toBeTruthy();
    expect(screen.getByText('A shop in Monroe.')).toBeTruthy();
  });

  it('keeps answers when going back', async () => {
    const user = await startExam();
    await user.click(screen.getByRole('radio', { name: 'One C' }));
    await user.click(screen.getByRole('button', { name: 'Next question' }));
    await user.click(screen.getByRole('button', { name: 'Previous question' }));
    expect((screen.getByRole('radio', { name: 'One C' }) as HTMLInputElement).checked).toBe(true);
  });

  it('can be answered with the keyboard alone', async () => {
    const user = await startExam();
    await user.tab(); // the first radio in the group
    await user.keyboard('{ArrowDown}');
    expect((screen.getByRole('radio', { name: 'One B' }) as HTMLInputElement).checked).toBe(true);
  });

  it('shows the server\'s "answer every question" note and keeps the answers when the server says one is missing', async () => {
    mocks.submitAttempt.mockResolvedValue({ incomplete: true, message: 'Please answer every question.' });
    const user = await startExam();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit exam' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Please answer every question.');
    expect(screen.queryByText(/You scored/)).toBeNull();
    expect((screen.getByRole('radio', { name: 'Three D' }) as HTMLInputElement).checked).toBe(true);
  });

  it('submits displayed indexes and shows the fail screen with lessons to review', async () => {
    mocks.submitAttempt.mockResolvedValue({ scorePct: 60, passed: false, reviewTopics: ['Lesson B', 'Unlinked topic'] });
    const user = await startExam();
    expect(screen.queryByRole('button', { name: 'Submit exam' })).toBeNull(); // only on the last question
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit exam' }));

    expect(mocks.submitAttempt).toHaveBeenCalledWith('att-1', { q1: 1, q2: 0, q3: 3 });
    await screen.findByText('You scored 60%');
    expect(screen.getByText('You need 80% to pass.')).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Topics to review' });
    const link = within(list).getByRole('link', { name: 'Lesson B' });
    expect(link.getAttribute('href')).toBe('/learn/fixture/b');
    expect(within(list).getByText('Unlinked topic')).toBeTruthy();
    expect(screen.queryByText(/correct answer/i)).toBeNull();
  });

  it('try again starts a fresh attempt immediately', async () => {
    mocks.submitAttempt.mockResolvedValue({ scorePct: 0, passed: false, reviewTopics: ['Lesson A'] });
    const user = await startExam();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit exam' }));
    await screen.findByText('You scored 0%');

    mocks.startAttempt.mockResolvedValue({ attemptId: 'att-2', questions: [{ qid: 'q9', prompt: 'Fresh prompt?', options: ['X', 'Y'] }] });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByText('Question 1 of 1');
    expect(screen.getByText('Fresh prompt?')).toBeTruthy();
    expect(mocks.startAttempt).toHaveBeenCalledTimes(2);
  });

  it('shows the badge and share links on a pass', async () => {
    mocks.submitAttempt.mockResolvedValue({
      scorePct: 80,
      passed: true,
      reviewTopics: [],
      badgeId: 'AbCdEfGhIjKlMnOpQrStUv',
      linkedInUrl: 'https://www.linkedin.com/profile/add?certId=AbCdEfGhIjKlMnOpQrStUv',
    });
    const user = await startExam();
    await answerAll(user);
    await user.click(screen.getByRole('button', { name: 'Submit exam' }));

    await screen.findByText('You passed — 80%');
    expect(screen.getByRole('img', { name: 'Fixture Course badge from Geaux AI' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View your badge' }).getAttribute('href')).toBe('/badges/AbCdEfGhIjKlMnOpQrStUv');
    const linkedIn = screen.getByRole('link', { name: /Add to LinkedIn/ });
    expect(linkedIn.getAttribute('href')).toBe('https://www.linkedin.com/profile/add?certId=AbCdEfGhIjKlMnOpQrStUv');
    expect(linkedIn.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('shows a calm error when the server refuses', async () => {
    mocks.startAttempt.mockRejectedValue(new Error('nope'));
    const user = userEvent.setup();
    render(<ExamForm {...props} />);
    await user.click(screen.getByRole('button', { name: 'Start the exam' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/could not start the exam/i);
    expect(screen.getByRole('button', { name: 'Start the exam' })).toBeTruthy();
  });
});
