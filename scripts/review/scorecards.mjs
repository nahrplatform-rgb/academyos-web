export const SCREEN_SCORECARD = [
  { id: 'visual_hierarchy', label: 'Visual hierarchy and readability', max: 20 },
  { id: 'responsive_layout', label: 'Layout and responsive behavior', max: 15 },
  { id: 'design_consistency', label: 'Design system consistency', max: 15 },
  { id: 'state_clarity', label: 'State clarity and feedback', max: 15 },
  { id: 'accessibility', label: 'Accessibility and input clarity', max: 15 },
  { id: 'task_efficiency', label: 'Task efficiency and discoverability', max: 10 },
  { id: 'content_trust', label: 'Content clarity and data trust', max: 10 },
];

export const WORKFLOW_SCORECARD = [
  { id: 'completion', label: 'Task completion and correctness', max: 30 },
  { id: 'feedback', label: 'Feedback and state visibility', max: 20 },
  { id: 'efficiency', label: 'Efficiency and clarity of steps', max: 15 },
  { id: 'recovery', label: 'Validation, error recovery, and retry', max: 15 },
  { id: 'permissions', label: 'Permission and data boundary behavior', max: 10 },
  { id: 'accessibility', label: 'Accessible interaction and input confidence', max: 10 },
];

export const ISSUE_SEVERITIES = [
  { id: 'S0', label: 'S0 · Critical blocker', description: 'Security/privacy breach, data loss, or a core path unusable for all affected users.' },
  { id: 'S1', label: 'S1 · High impact', description: 'A major task fails, permissions are wrong, or substantial user harm is likely.' },
  { id: 'S2', label: 'S2 · Significant friction', description: 'A common task is confusing, inefficient, or recoverable only with extra effort.' },
  { id: 'S3', label: 'S3 · Polish', description: 'A localized visual, wording, or interaction refinement.' },
];

export function validateScore(card, values) {
  if (!Array.isArray(card) || !values || typeof values !== 'object') return { ok: false, error: 'Invalid scorecard.' };
  const normalized = {};
  for (const dimension of card) {
    const value = values[dimension.id];
    if (!Number.isInteger(value) || value < 0 || value > dimension.max) {
      return { ok: false, error: `${dimension.label} must be a whole number from 0 to ${dimension.max}.` };
    }
    normalized[dimension.id] = value;
  }
  return { ok: true, values: normalized, total: Object.values(normalized).reduce((sum, value) => sum + value, 0) };
}
