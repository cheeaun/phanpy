export default function formatDuration(time) {
  if (!time) return;
  // Round once and split the rounded value, so 59.6s is 1:00 and not 0:60
  const total = Math.round(time);
  let hours = Math.floor(total / 3600);
  let minutes = Math.floor((total % 3600) / 60);
  let seconds = total % 60;

  if (hours === 0) {
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  } else {
    return `${hours}:${minutes.toString().padStart(2, '0')}:${seconds
      .toString()
      .padStart(2, '0')}`;
  }
}
