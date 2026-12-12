export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const iconName =
    type === 'success'
      ? 'check-circle-2'
      : type === 'warning'
      ? 'alert-triangle'
      : type === 'error'
      ? 'x-circle'
      : 'info';

  const iconColor =
    type === 'success'
      ? '#16A34A'
      : type === 'warning'
      ? '#EA580C'
      : type === 'error'
      ? '#EF4444'
      : '#0284C7';

  toast.innerHTML = `
    <i data-lucide="${iconName}" style="width:18px;height:18px;color:${iconColor};flex-shrink:0;"></i>
    <span style="flex:1;">${message}</span>
  `;

  container.appendChild(toast);
  if (window.lucide) window.lucide.createIcons({ nodes: [toast] });

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    toast.style.transition = 'all 0.2s ease';
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}
