export const STORY_REWARDS = { underside: { weapon: null, gear: {}, title: '' }, island: { weapon: null, gear: {}, title: '' } };
export function hasStoryReward(profile, which) { return !!profile.storyRewards?.[which]; }
export async function grantStoryReward(app, which) { (app.profile.storyRewards ||= {})[which] = true; app.save(); }
