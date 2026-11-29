const DEFAULT_MODEL = 'gpt-4.1-nano';
const DEFAULT_BASE_URL = 'https://api.openai.com/v1/';

let lastSelection = '';
let lastPrompt = null;

document.addEventListener('DOMContentLoaded', () => {
    initializePromptOptions();
    hydrateSettingsForm();
    bindLlmUi();
});

function bindLlmUi() {
    document.getElementById('ask-ai-button')?.addEventListener('click', openAskModal);
    document.getElementById('ask-send-button')?.addEventListener('click', sendAskRequest);
    document.getElementById('ask-copy-button')?.addEventListener('click', copyAskResult);
    document.getElementById('ask-retry-button')?.addEventListener('click', retryAskRequest);
    document.getElementById('export-menu-item')?.addEventListener('click', (event) => {
        event.preventDefault();
        exportMarkedText();
    });
    document.getElementById('settings-menu-item')?.addEventListener('click', (event) => {
        event.preventDefault();
        UIkit.modal('#settings-modal').show();
    });
    document.getElementById('settings-form')?.addEventListener('submit', saveSettings);
}

function getPromptDefinitions() {
    const node = document.getElementById('tm-prompts');
    if (!node) {
        return [];
    }
    try {
        const prompts = JSON.parse(node.textContent || '[]');
        return Array.isArray(prompts) ? prompts : [];
    } catch (error) {
        console.error('Failed to parse prompts JSON', error);
        return [];
    }
}

function initializePromptOptions() {
    const select = document.getElementById('prompt-select');
    const prompts = getPromptDefinitions();
    if (!select) {
        return;
    }

    select.innerHTML = '';
    prompts.forEach((prompt, index) => {
        const option = document.createElement('option');
        option.value = String(index);
        option.textContent = prompt.name;
        select.appendChild(option);
    });

    if (prompts.length === 0) {
        document.getElementById('ask-ai-button').disabled = true;
    }
}

function openAskModal() {
    const selection = (window.getSelection()?.toString() || '').trim();
    if (!selection) {
        showAlert('No text selected.', 'warning');
        return;
    }

    const settings = loadOpenAiSettings();
    if (!settings.apiKey) {
        UIkit.modal('#ask-missing-key-modal').show();
        return;
    }

    lastSelection = selection;
    document.getElementById('selection-preview').value = selection;
    UIkit.modal('#ask-modal').show();
}

function retryAskRequest() {
    if (!lastPrompt || !lastSelection) {
        return;
    }
    requestChatCompletion(lastPrompt, lastSelection);
}

function sendAskRequest() {
    const prompts = getPromptDefinitions();
    const select = document.getElementById('prompt-select');
    const selectedPrompt = prompts[Number(select?.value || 0)];
    if (!selectedPrompt) {
        showAlert('No prompt selected.', 'warning');
        return;
    }
    if (!lastSelection) {
        showAlert('No text selected.', 'warning');
        return;
    }

    lastPrompt = selectedPrompt;
    requestChatCompletion(selectedPrompt, lastSelection);
}

function requestChatCompletion(promptDefinition, selectedText) {
    const settings = loadOpenAiSettings();
    const promptContent = promptDefinition.template.replace('{input_text}', selectedText);

    UIkit.modal('#ask-modal').hide();
    UIkit.modal('#ask-result-modal').show();
    renderAskLoading(true);
    renderAskError('');
    renderAskResult('');

    fetch(`${settings.baseUrl}chat/completions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${settings.apiKey}`,
        },
        body: JSON.stringify({
            model: settings.model,
            messages: [{ role: 'user', content: promptContent }],
            response_format: {
                type: 'json_schema',
                json_schema: {
                    name: 'text_marker_answer',
                    strict: true,
                    schema: {
                        type: 'object',
                        properties: {
                            answer: { type: 'string' },
                        },
                        required: ['answer'],
                        additionalProperties: false,
                    },
                },
            },
        }),
    })
        .then(async (response) => {
            if (!response.ok) {
                const text = await response.text();
                let detail = text;
                try {
                    const json = JSON.parse(text);
                    if (json.error?.message) {
                        detail = json.error.message;
                    }
                } catch (error) {
                    // Keep raw text when the error payload is not JSON.
                }
                throw new Error(`API Error: ${response.status} ${response.statusText} - ${detail}`);
            }
            return response.json();
        })
        .then((data) => {
            const answer = parseStructuredAnswer(data);
            renderAskResult(answer);
            renderAskLoading(false);
        })
        .catch((error) => {
            console.error('Ask AI failed', error);
            renderAskLoading(false);
            renderAskError(error.message);
        });
}

function parseStructuredAnswer(data) {
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
        throw new Error('No answer returned from API.');
    }
    try {
        const parsed = JSON.parse(content);
        if (!parsed.answer) {
            throw new Error('Invalid answer payload.');
        }
        return parsed.answer;
    } catch (error) {
        throw new Error('Failed to parse structured response from API.');
    }
}

function renderAskLoading(isLoading) {
    document.getElementById('ask-loading').hidden = !isLoading;
}

function renderAskError(message) {
    const errorNode = document.getElementById('ask-error-text');
    errorNode.hidden = !message;
    errorNode.textContent = message;
}

function renderAskResult(message) {
    document.getElementById('ask-result-text').textContent = message;
}

function copyAskResult() {
    const text = document.getElementById('ask-result-text').textContent || '';
    if (!text) {
        return;
    }
    navigator.clipboard.writeText(text)
        .then(() => showAlert('Copied to clipboard.', 'success'))
        .catch((error) => {
            console.error('Failed to copy answer', error);
            showAlert('Failed to copy to clipboard.');
        });
}

function loadOpenAiSettings() {
    return {
        apiKey: localStorage.getItem('tm-openai-api-key') || '',
        model: localStorage.getItem('tm-openai-model') || DEFAULT_MODEL,
        baseUrl: localStorage.getItem('tm-openai-base-url') || DEFAULT_BASE_URL,
    };
}

function hydrateSettingsForm() {
    const accessKey = localStorage.getItem('aws_access_key');
    const secretKey = localStorage.getItem('aws_secret_key');
    const bucketName = localStorage.getItem('aws_bucket_name');
    const region = localStorage.getItem('aws_region');
    const openAi = loadOpenAiSettings();

    if (accessKey) document.getElementById('access-key').value = accessKey;
    if (secretKey) document.getElementById('secret-key').value = secretKey;
    if (bucketName) document.getElementById('bucket-name').value = bucketName;
    if (region) document.getElementById('region').value = region;
    document.getElementById('openai-api-key').value = openAi.apiKey;
    document.getElementById('openai-model').value = openAi.model;
    document.getElementById('openai-base-url').value = openAi.baseUrl;
}

function saveSettings(event) {
    event.preventDefault();
    localStorage.setItem('aws_access_key', document.getElementById('access-key').value);
    localStorage.setItem('aws_secret_key', document.getElementById('secret-key').value);
    localStorage.setItem('aws_bucket_name', document.getElementById('bucket-name').value);
    localStorage.setItem('aws_region', document.getElementById('region').value);
    localStorage.setItem('tm-openai-api-key', document.getElementById('openai-api-key').value);
    localStorage.setItem('tm-openai-model', document.getElementById('openai-model').value || DEFAULT_MODEL);
    localStorage.setItem('tm-openai-base-url', document.getElementById('openai-base-url').value || DEFAULT_BASE_URL);
    UIkit.modal('#settings-modal').hide();
    showAlert('Settings saved.', 'success');
}
