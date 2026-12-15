// Browser-only flag: true while the auto-lock screen is showing.
// Things that poll the server (like the bell) skip their check while it is true.
export const lockState = { locked: false };
