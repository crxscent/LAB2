const { app, BrowserWindow, Menu, dialog, ipcMain } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow;
let currentFilePath = null;
let isModified = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile('index.html');
  updateTitle();

  mainWindow.on('close', async (e) => {
    if (isModified) {
      e.preventDefault();
      const shouldClose = await promptSaveChanges();
      if (shouldClose) {
        isModified = false;
        mainWindow.close();
      }
    }
  });
}

function updateTitle() {
  const fileName = currentFilePath ? path.basename(currentFilePath) : 'Untitled';
  const modified = isModified ? ' *' : '';
  mainWindow.setTitle(`${fileName}${modified} - Text Editor`);
}

function buildMenu() {
  const template = [
    {
      label: 'File',
      submenu: [
        {
          label: 'New',
          accelerator: 'CmdOrCtrl+N',
          click: () => handleNew()
        },
        {
          label: 'Open...',
          accelerator: 'CmdOrCtrl+O',
          click: () => handleOpen()
        },
        { type: 'separator' },
        {
          label: 'Save',
          accelerator: 'CmdOrCtrl+S',
          click: () => handleSave()
        },
        {
          label: 'Save As...',
          accelerator: 'CmdOrCtrl+Shift+S',
          click: () => handleSaveAs()
        },
        { type: 'separator' },
        {
          label: 'Exit',
          accelerator: 'CmdOrCtrl+Q',
          click: () => app.quit()
        }
      ]
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' },
        { role: 'redo' },
        { type: 'separator' },
        { role: 'cut' },
        { role: 'copy' },
        { role: 'paste' },
        { role: 'selectAll' }
      ]
    }
  ];

  const menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
}

async function promptSaveChanges() {
  const result = await dialog.showMessageBox(mainWindow, {
    type: 'warning',
    buttons: ['Save', "Don't Save", 'Cancel'],
    defaultId: 0,
    cancelId: 2,
    title: 'Unsaved Changes',
    message: 'Do you want to save the changes?',
    detail: 'Your changes will be lost if you don\'t save them.'
  });

  if (result.response === 0) {
    return await handleSave();
  } else if (result.response === 1) {
    return true;
  }
  return false;
}

async function handleNew() {
  if (isModified) {
    const proceed = await promptSaveChanges();
    if (!proceed) return;
  }
  currentFilePath = null;
  isModified = false;
  mainWindow.webContents.send('file-new');
  updateTitle();
}

async function handleOpen() {
  if (isModified) {
    const proceed = await promptSaveChanges();
    if (!proceed) return;
  }

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Text Files', extensions: ['txt', 'md', 'js', 'html', 'css', 'json', 'xml', 'csv', 'log'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    try {
      const content = fs.readFileSync(filePath, 'utf-8');
      currentFilePath = filePath;
      isModified = false;
      mainWindow.webContents.send('file-opened', { content, filePath });
      updateTitle();
    } catch (err) {
      dialog.showErrorBox('Error', `Failed to open file: ${err.message}`);
    }
  }
}

async function handleSave() {
  if (!currentFilePath) {
    return await handleSaveAs();
  }

  try {
    const content = await mainWindow.webContents.executeJavaScript(
      'document.getElementById("editor").value'
    );
    fs.writeFileSync(currentFilePath, content, 'utf-8');
    isModified = false;
    mainWindow.webContents.send('file-saved', currentFilePath);
    updateTitle();
    return true;
  } catch (err) {
    dialog.showErrorBox('Error', `Failed to save file: ${err.message}`);
    return false;
  }
}

async function handleSaveAs() {
  const result = await dialog.showSaveDialog(mainWindow, {
    defaultPath: currentFilePath || 'untitled.txt',
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePath) {
    currentFilePath = result.filePath;
    try {
      const content = await mainWindow.webContents.executeJavaScript(
        'document.getElementById("editor").value'
      );
      fs.writeFileSync(currentFilePath, content, 'utf-8');
      isModified = false;
      mainWindow.webContents.send('file-saved', currentFilePath);
      updateTitle();
      return true;
    } catch (err) {
      dialog.showErrorBox('Error', `Failed to save file: ${err.message}`);
      return false;
    }
  }
  return false;
}

ipcMain.on('content-modified', () => {
  if (!isModified) {
    isModified = true;
    updateTitle();
  }
});

ipcMain.handle('get-file-path', () => {
  return currentFilePath;
});

app.whenReady().then(() => {
  buildMenu();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
