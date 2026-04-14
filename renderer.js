const editor = document.getElementById('editor');
const statusPath = document.getElementById('status-path');
const statusLength = document.getElementById('status-length');

let isModified = false;

function updateStatus(filePath) {
  statusPath.textContent = filePath || 'New File';
}

function updateLength() {
  const text = editor.value;
  const lines = text.split('\n').length;
  const chars = text.length;
  statusLength.textContent = `Lines: ${lines} | Characters: ${chars}`;
}

editor.addEventListener('input', () => {
  if (!isModified) {
    isModified = true;
    window.electronAPI.notifyContentModified();
  }
  updateLength();
});

window.electronAPI.onFileNew(() => {
  editor.value = '';
  isModified = false;
  updateStatus(null);
  updateLength();
});

window.electronAPI.onFileOpened(({ content, filePath }) => {
  editor.value = content;
  isModified = false;
  updateStatus(filePath);
  updateLength();
});

window.electronAPI.onFileSaved((filePath) => {
  isModified = false;
  updateStatus(filePath);
});

updateStatus(null);
updateLength();
editor.focus();
