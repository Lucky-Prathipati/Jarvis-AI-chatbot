
/**
 * Jarvis AI — Professional Frosted Glass Workspace
 * Developed by Lucky
 * Built with HTML5, CSS3, JavaScript (ES6+), Bootstrap 5, and Google Gemini API.
 */

// Configuration and State
if (localStorage.getItem('app_theme') === 'dark') {
  localStorage.setItem('app_theme', 'light');
}

const AppState = {
  apiConfigured: false,
  model: localStorage.getItem('gemini_model') || 'gemini-3.1-flash-lite',
  systemInstruction: localStorage.getItem('gemini_system_instruction') ||
    'You are Jarvis AI, an intelligent, precise, and sophisticated personal AI assistant developed by Lucky. Provide concise, professional, and accurate answers.',
  temperature: parseFloat(localStorage.getItem('gemini_temp')) || 0.7,
  theme: 'light',
  conversationHistory: [],
  isGenerating: false
};

// DOM Elements
const DOM = {
  html: document.documentElement,
  sidebar: document.getElementById('sidebar'),
  sidebarOverlay: document.getElementById('sidebarOverlay'),
  sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
  sidebarCloseBtn: document.getElementById('sidebarCloseBtn'),
  newChatBtn: document.getElementById('newChatBtn'),
  recentChatsList: document.getElementById('recentChatsList'),

  chatViewport: document.getElementById('chatViewport'),
  chatMessages: document.getElementById('chatMessages'),
  chatForm: document.getElementById('chatForm'),
  userInput: document.getElementById('userInput'),
  sendBtn: document.getElementById('sendBtn'),
  typingIndicator: document.getElementById('typingIndicator'),
  welcomeScreen: document.getElementById('welcomeScreen'),
  suggestionCards: document.getElementById('suggestionCards'),
  apiKeyBanner: document.getElementById('apiKeyBanner'),
  activeModelBadge: document.getElementById('activeModelBadge'),
  modelDropdownMenu: document.getElementById('modelDropdownMenu'),

  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIcon: document.getElementById('themeIcon'),
  highlightTheme: document.getElementById('highlightTheme'),

  clearChatBtn: document.getElementById('clearChatBtn'),
  exportChatBtn: document.getElementById('exportChatBtn'),

  // Settings Modal elements
  apiKeyInput: document.getElementById('apiKeyInput'),
  toggleApiKeyVisibility: document.getElementById('toggleApiKeyVisibility'),
  eyeIcon: document.getElementById('eyeIcon'),
  modelSelect: document.getElementById('modelSelect'),
  systemInstructionInput: document.getElementById('systemInstructionInput'),
  tempRange: document.getElementById('tempRange'),
  tempVal: document.getElementById('tempVal'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  resetApiKeyBtn: document.getElementById('resetApiKeyBtn'),
  settingsModal: new bootstrap.Modal(document.getElementById('settingsModal')),

  // Toast
  appToast: document.getElementById('appToast'),
  toastMessage: document.getElementById('toastMessage')
};

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initSettings();

  // Remove any API key saved by the previous frontend version.
  localStorage.removeItem('gemini_api_key');

  initMarked();
  setupEventListeners();
  checkApiKeyStatus();
  updateModelDisplay(AppState.model);
});

/**
 * Configure Marked.js options and custom renderer for code blocks
 */
function initMarked() {
  if (typeof marked !== 'undefined') {
    const renderer = new marked.Renderer();

    renderer.code = function ({ text, lang }) {
      const language = lang || 'plaintext';
      let highlighted = text;

      if (typeof hljs !== 'undefined') {
        try {
          if (hljs.getLanguage(language)) {
            highlighted = hljs.highlight(text, { language }).value;
          } else {
            highlighted = hljs.highlightAuto(text).value;
          }
        } catch (e) {
          console.warn('Highlight.js failed to highlight code block', e);
        }
      }

      const escapedText = encodeURIComponent(text);

      return `
        <div class="code-block-wrapper">
          <div class="code-header">
            <span>${escapeHtml(language)}</span>
            <button class="copy-code-btn" data-code="${escapedText}" onclick="copyCodeFromBtn(this)">
              <i class="bi bi-clipboard"></i> Copy
            </button>
          </div>
          <pre><code class="hljs language-${escapeHtml(language)}">${highlighted}</code></pre>
        </div>
      `;
    };

    marked.setOptions({
      renderer: renderer,
      breaks: true,
      gfm: true
    });
  }
}

/**
 * Setup Event Listeners
 */
function setupEventListeners() {
  // Chat submit form
  if (DOM.chatForm) {
    DOM.chatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSendMessage();
    });
  }

  // Textarea input auto-grow and keyboard shortcuts
  if (DOM.userInput) {
    DOM.userInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    });

    DOM.userInput.addEventListener('input', autoResizeTextarea);
  }

  // Suggestion cards
  if (DOM.suggestionCards) {
    DOM.suggestionCards.addEventListener('click', (e) => {
      const card = e.target.closest('.glass-card-item, .suggestion-card');

      if (card && !AppState.isGenerating) {
        const prompt = card.getAttribute('data-prompt');
        DOM.userInput.value = prompt;
        autoResizeTextarea();
        handleSendMessage();
      }
    });
  }

  // Sidebar Controls
  if (DOM.sidebarToggleBtn) {
    DOM.sidebarToggleBtn.addEventListener('click', toggleSidebar);
  }

  if (DOM.sidebarCloseBtn) {
    DOM.sidebarCloseBtn.addEventListener('click', closeMobileSidebar);
  }

  if (DOM.sidebarOverlay) {
    DOM.sidebarOverlay.addEventListener('click', closeMobileSidebar);
  }

  // New Chat Button
  if (DOM.newChatBtn) {
    DOM.newChatBtn.addEventListener('click', startNewChat);
  }

  // Model Picker Dropdown
  if (DOM.modelDropdownMenu) {
    DOM.modelDropdownMenu.addEventListener('click', (e) => {
      const item = e.target.closest('[data-model]');

      if (item) {
        const modelName = item.getAttribute('data-model');
        setActiveModel(modelName);
      }
    });
  }

  // Clear Chat History
  if (DOM.clearChatBtn) {
    DOM.clearChatBtn.addEventListener('click', () => {
      if (AppState.conversationHistory.length === 0) return;

      if (confirm('Start a new conversation with Jarvis?')) {
        startNewChat();
        showToast('Conversation cleared.');
      }
    });
  }

  // Export Chat
  if (DOM.exportChatBtn) {
    DOM.exportChatBtn.addEventListener('click', exportChatHistory);
  }

  // Theme Toggle
  if (DOM.themeToggleBtn) {
    DOM.themeToggleBtn.addEventListener('click', toggleTheme);
  }

  // Settings: Temperature Range
  if (DOM.tempRange) {
    DOM.tempRange.addEventListener('input', (e) => {
      DOM.tempVal.textContent = e.target.value;
    });
  }

  // API key is managed only on the server.
  if (DOM.apiKeyInput) {
    DOM.apiKeyInput.value = '';
    DOM.apiKeyInput.placeholder = 'Configured securely on the server (.env)';
    DOM.apiKeyInput.disabled = true;
  }

  if (DOM.toggleApiKeyVisibility) {
    DOM.toggleApiKeyVisibility.disabled = true;
  }

  if (DOM.resetApiKeyBtn) {
    DOM.resetApiKeyBtn.classList.add('d-none');
  }

  // Settings: Save button
  if (DOM.saveSettingsBtn) {
    DOM.saveSettingsBtn.addEventListener('click', saveSettings);
  }
}

/**
 * Sidebar Toggle Logic
 */
function toggleSidebar() {
  if (window.innerWidth < 992) {
    DOM.sidebar.classList.toggle('show');
    DOM.sidebarOverlay.classList.toggle('show');
  } else {
    DOM.sidebar.classList.toggle('collapsed');
  }
}

function closeMobileSidebar() {
  DOM.sidebar.classList.remove('show');
  DOM.sidebarOverlay.classList.remove('show');
}

/**
 * Start New Chat
 */
function startNewChat() {
  AppState.conversationHistory = [];
  DOM.chatMessages.innerHTML = '';
  DOM.welcomeScreen.classList.remove('d-none');
  DOM.userInput.value = '';
  DOM.userInput.style.height = 'auto';
  DOM.userInput.focus();
  closeMobileSidebar();
}

/**
 * Handle Sending Message
 */
async function handleSendMessage() {
  const text = DOM.userInput.value.trim();

  if (!text || AppState.isGenerating) return;

  // Verify server API configuration
  if (!AppState.apiConfigured) {
    await checkApiKeyStatus();

    if (!AppState.apiConfigured) {
      showToast(
        'Gemini API key is not configured on the server. Add it to .env and restart the server.'
      );
      return;
    }
  }

  // Hide welcome screen
  DOM.welcomeScreen.classList.add('d-none');

  // Reset textarea
  DOM.userInput.value = '';
  DOM.userInput.style.height = 'auto';

  // Append user message to chat UI and conversation history
  appendMessage('user', text);

  AppState.conversationHistory.push({
    role: 'user',
    parts: [{ text: text }]
  });

  // Disable input while generating
  setLoadingState(true);

  try {
    const botReply = await callGeminiAPI(AppState.conversationHistory);

    // Append Bot message to UI and history
    appendMessage('model', botReply);

    AppState.conversationHistory.push({
      role: 'model',
      parts: [{ text: botReply }]
    });

  } catch (error) {
    console.error('Gemini API Error:', error);
    appendErrorMessage(
      error.message || 'An error occurred while connecting to Jarvis AI.'
    );

  } finally {
    setLoadingState(false);
    DOM.userInput.focus();
  }
}

/**
 * Call secure backend API endpoint
 * The API key is never sent to the browser.
 */
async function callGeminiAPI(history) {
  const requestBody = {
    contents: history,
    model: AppState.model,
    temperature: AppState.temperature,
    systemInstruction: AppState.systemInstruction
  };

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(requestBody)
  });

  let data;

  try {
    data = await response.json();
  } catch (error) {
    throw new Error(
      'The server returned an invalid response. Please try again.'
    );
  }

  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed with status ${response.status}.`
    );
  }

  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Jarvis returned an empty response. Please try again.');
  }

  return data.reply;
}

/**
 * Append Message Bubble to UI
 */
function appendMessage(role, text) {
  const isUser = role === 'user';
  const row = document.createElement('div');

  row.className = `message-row ${isUser ? 'user-row' : 'bot-row'}`;

  const timeStr = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  let renderedContent = '';

  if (isUser) {
    renderedContent = escapeHtml(text).replace(/\n/g, '<br>');
  } else {
    try {
      renderedContent =
        typeof marked !== 'undefined'
          ? marked.parse(text)
          : escapeHtml(text);
    } catch (err) {
      renderedContent = escapeHtml(text);
    }
  }

  const meta = `
    <div class="message-meta text-${isUser ? 'end' : 'start'}">
      ${isUser ? 'You' : 'Jarvis AI'} • ${timeStr}
    </div>
  `;

  row.innerHTML = `
    <div class="d-flex flex-column align-items-${isUser ? 'end' : 'start'}">
      <div class="message-bubble">${renderedContent}</div>
      ${meta}
    </div>
  `;

  DOM.chatMessages.appendChild(row);
  scrollToBottom();
}

/**
 * Append Error Message
 */
function appendErrorMessage(message) {
  const row = document.createElement('div');

  row.className = 'message-row bot-row';

  row.innerHTML = `
    <div class="d-flex flex-column align-items-start">
      <div class="message-bubble border-danger text-danger bg-danger-subtle">
        <i class="bi bi-exclamation-circle-fill me-1"></i>
        ${escapeHtml(message)}
      </div>
    </div>
  `;

  DOM.chatMessages.appendChild(row);
  scrollToBottom();
}

/**
 * Auto resize textarea based on content length
 */
function autoResizeTextarea() {
  DOM.userInput.style.height = 'auto';

  const newHeight = Math.min(DOM.userInput.scrollHeight, 140);

  DOM.userInput.style.height = `${newHeight}px`;
}

/**
 * Scroll to bottom of message container
 */
function scrollToBottom() {
  DOM.chatViewport.scrollTo({
    top: DOM.chatViewport.scrollHeight,
    behavior: 'smooth'
  });
}

/**
 * Set loading/generating state
 */
function setLoadingState(isLoading) {
  AppState.isGenerating = isLoading;
  DOM.sendBtn.disabled = isLoading;
  DOM.userInput.disabled = isLoading;

  if (isLoading) {
    DOM.typingIndicator.classList.remove('d-none');
    scrollToBottom();
  } else {
    DOM.typingIndicator.classList.add('d-none');
  }
}

/**
 * Export Chat History as Markdown file
 */
function exportChatHistory() {
  if (AppState.conversationHistory.length === 0) {
    showToast('No messages to export.');
    return;
  }

  let markdown = `# Jarvis AI Conversation Export\n`;

  markdown += `**Developed by:** Lucky\n`;
  markdown += `**Date:** ${new Date().toLocaleString()}\n`;
  markdown += `**Model:** ${AppState.model}\n\n---\n\n`;

  AppState.conversationHistory.forEach((msg) => {
    const roleName = msg.role === 'user' ? 'User' : 'Jarvis AI';
    const messageText = msg.parts.map(p => p.text).join('\n');

    markdown += `### ${roleName}:\n${messageText}\n\n`;
  });

  const blob = new Blob(
    [markdown],
    { type: 'text/markdown;charset=utf-8;' }
  );

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  a.href = url;
  a.download = `jarvis-chat-${Date.now()}.md`;

  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  URL.revokeObjectURL(url);

  showToast('Transcript exported.');
}

/**
 * Copy Code block helper
 */
window.copyCodeFromBtn = function (button) {
  const encodedCode = button.getAttribute('data-code');
  const code = decodeURIComponent(encodedCode);

  navigator.clipboard.writeText(code).then(() => {
    const originalHTML = button.innerHTML;

    button.innerHTML = `<i class="bi bi-check2"></i> Copied`;
    button.style.color = '#10b981';

    setTimeout(() => {
      button.innerHTML = originalHTML;
      button.style.color = '';
    }, 2000);

  }).catch(err => {
    console.error('Failed to copy code:', err);
    showToast('Failed to copy code.');
  });
};

/**
 * Model Management
 */
function setActiveModel(modelName) {
  AppState.model = modelName;

  localStorage.setItem('gemini_model', modelName);

  DOM.modelSelect.value = modelName;

  updateModelDisplay(modelName);

  showToast(`Active model: ${modelName}`);
}

function updateModelDisplay(modelName) {
  if (DOM.activeModelBadge) {
    DOM.activeModelBadge.textContent = modelName;
  }

  if (DOM.modelDropdownMenu) {
    DOM.modelDropdownMenu.querySelectorAll('.dropdown-item').forEach(item => {
      if (item.getAttribute('data-model') === modelName) {
        item.classList.add('active');
      } else {
        item.classList.remove('active');
      }
    });
  }
}

/**
 * Theme Management
 */
function initTheme() {
  AppState.theme = 'light';

  localStorage.setItem('app_theme', 'light');

  DOM.html.setAttribute('data-bs-theme', 'light');

  updateThemeIcon();
}

function toggleTheme() {
  AppState.theme =
    AppState.theme === 'dark' ? 'light' : 'dark';

  DOM.html.setAttribute('data-bs-theme', AppState.theme);

  localStorage.setItem('app_theme', AppState.theme);

  updateThemeIcon();
}

function updateThemeIcon() {
  if (AppState.theme === 'dark') {
    DOM.themeIcon.className = 'bi bi-sun-fill';

    if (DOM.highlightTheme) {
      DOM.highlightTheme.href =
        'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github-dark.min.css';
    }

  } else {
    DOM.themeIcon.className = 'bi bi-moon-stars';

    if (DOM.highlightTheme) {
      DOM.highlightTheme.href =
        'https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/github.min.css';
    }
  }
}

/**
 * Settings Management
 */
function initSettings() {
  // API key is configured only in the server .env file.
  if (DOM.apiKeyInput) {
    DOM.apiKeyInput.value = '';
    DOM.apiKeyInput.placeholder =
      'Configured securely on the server (.env)';
    DOM.apiKeyInput.disabled = true;
  }

  if (DOM.toggleApiKeyVisibility) {
    DOM.toggleApiKeyVisibility.disabled = true;
  }

  if (DOM.resetApiKeyBtn) {
    DOM.resetApiKeyBtn.classList.add('d-none');
  }

  DOM.modelSelect.value = AppState.model;
  DOM.systemInstructionInput.value = AppState.systemInstruction;
  DOM.tempRange.value = AppState.temperature;
  DOM.tempVal.textContent = AppState.temperature;
}

function saveSettings() {
  const newModel = DOM.modelSelect.value;
  const newSystemPrompt = DOM.systemInstructionInput.value.trim();
  const newTemp = parseFloat(DOM.tempRange.value);

  AppState.model = newModel;
  AppState.systemInstruction = newSystemPrompt;
  AppState.temperature = Number.isFinite(newTemp) ? newTemp : 0.7;

  localStorage.setItem('gemini_model', newModel);
  localStorage.setItem('gemini_system_instruction', newSystemPrompt);
  localStorage.setItem(
    'gemini_temp',
    AppState.temperature.toString()
  );

  // Remove any API key left by an older version.
  localStorage.removeItem('gemini_api_key');

  updateModelDisplay(newModel);

  checkApiKeyStatus();

  DOM.settingsModal.hide();

  showToast(
    'Preferences saved. API key remains securely on the server.'
  );
}

/**
 * Check API Key Status from the backend
 */
async function checkApiKeyStatus() {
  try {
    const response = await fetch('/api/status', {
      method: 'GET',
      cache: 'no-store'
    });

    if (!response.ok) {
      throw new Error(`Status check failed: ${response.status}`);
    }

    const data = await response.json();

    AppState.apiConfigured = data.configured === true;

    if (DOM.apiKeyBanner) {
      DOM.apiKeyBanner.classList.toggle(
        'd-none',
        AppState.apiConfigured
      );

      if (!AppState.apiConfigured) {
        DOM.apiKeyBanner.textContent =
          'Gemini API key is not configured. Add GEMINI_API_KEY to your server .env file and restart Jarvis.';
      }
    }

  } catch (error) {
    console.error(
      'Could not check server API configuration:',
      error
    );

    AppState.apiConfigured = false;

    if (DOM.apiKeyBanner) {
      DOM.apiKeyBanner.classList.remove('d-none');

      DOM.apiKeyBanner.textContent =
        'Cannot connect to the Jarvis server. Start the Node.js server and refresh this page.';
    }
  }

  return AppState.apiConfigured;
}

/**
 * Show Toast Alert
 */
function showToast(message) {
  DOM.toastMessage.textContent = message;

  const toast = new bootstrap.Toast(DOM.appToast);

  toast.show();
}

/**
 * Utility: HTML Escaper
 */
function escapeHtml(string) {
  if (!string) return '';

  return String(string)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
