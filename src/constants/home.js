export const getMaxHomeMembers = (home) =>
  home?.limits?.maxMembers || (home?.effective_plan === "FREE" ? 4 : 8);
