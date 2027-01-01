(() => {
  const form = document.getElementById('hub-question');
  const question = form.elements.question;
  const submit = document.getElementById('ask-submit');
  const stop = document.getElementById('ask-stop');
  const status = document.getElementById('ask-status');
  const result = document.getElementById('ask-result');
  const answer = document.getElementById('ask-answer');
  const sources = document.getElementById('ask-sources');
  const save = document.getElementById('ask-save');
  const discard = document.getElementById('ask-discard');
  const thread = document.getElementById('ask-thread');
  const saveStatus = document.getElementById('ask-save-status');
  const saveHint = saveStatus.textContent;
  const initialStatus = status.textContent;
  let pair;
  let controller;

  async function post(url, data, signal) {
    const response = await fetch(url, {
      method: 'POST', redirect: 'error', signal,
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': form.elements._csrf.value },
      body: JSON.stringify(data),
    });
    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.error || 'Reload the page and try again.');
    }
    return response;
  }

  async function readAnswer(response) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let pending = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) throw new Error('The search ended early. Please try again.');
      const lines = (pending + decoder.decode(value, { stream: true })).split('\n');
      pending = lines.pop();
      for (const line of lines) {
        if (!line) continue; // Keep-alive during long local generations.
        const event = JSON.parse(line);
        if (event.stage === 'error') throw new Error(event.error);
        if (event.stage === 'done') return event;
        status.textContent = event.stage === 'answer'
          ? 'Writing the answer…'
          : 'Checking entry ' + (event.checked + 1) + ' of ' + event.total + '…';
      }
    }
  }

  function showAnswer(event) {
    pair = event.pair;
    question.value = pair.question;
    answer.textContent = pair.answer;
    sources.hidden = !event.sources.length;
    sources.open = false;
    sources.querySelector('summary').textContent = 'Relevant knowledge (' + event.sources.length + ')';
    const list = sources.querySelector('ul');
    for (const source of event.sources) {
      const link = document.createElement('a');
      link.textContent = source.title + ' · v' + source.version;
      link.href = '?tab=knowledge&entry=' + encodeURIComponent(source.id);
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      list.appendChild(document.createElement('li')).appendChild(link);
    }
    status.textContent = 'Search complete. This answer is private until saved.';
    saveStatus.textContent = saveHint;
    saveStatus.classList.remove('wh-warning');
    result.hidden = false;
    document.getElementById('ask-answer-title').focus();
  }

  submit.disabled = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (controller || pair || !question.value.trim()) return;
    controller = new AbortController();
    question.readOnly = true;
    submit.hidden = true;
    stop.hidden = false;
    status.classList.remove('wh-warning');
    status.textContent = 'Loading knowledge…';
    try {
      const response = await post(form.action, { question: question.value }, controller.signal);
      const data = await readAnswer(response);
      if (!controller.signal.aborted) showAnswer(data);
    } catch (error) {
      if (!controller.signal.aborted) {
        status.textContent = error.message;
        status.classList.add('wh-warning');
      }
    } finally {
      if (controller.signal.aborted) status.textContent = 'Search stopped.';
      controller = null;
      stop.hidden = true;
      submit.hidden = question.readOnly = !!pair;
    }
  });
  stop.addEventListener('click', () => controller?.abort());

  save.addEventListener('click', async () => {
    if (!pair || save.disabled) return;
    save.disabled = discard.disabled = true;
    saveStatus.classList.remove('wh-warning');
    saveStatus.textContent = 'Saving…';
    try {
      const response = await post(form.action + '/save', pair);
      const { threadId } = await response.json();
      thread.href = '?thread=custom:' + encodeURIComponent(threadId);
      thread.hidden = false;
      save.hidden = true;
      discard.textContent = 'Ask another question';
      saveStatus.textContent = 'Saved to hub history.';
      status.textContent = 'Shared with this hub.';
    } catch (error) {
      saveStatus.textContent = error.message;
      saveStatus.classList.add('wh-warning');
    } finally {
      save.disabled = discard.disabled = false;
    }
  });

  discard.addEventListener('click', () => {
    pair = null;
    question.value = answer.textContent = '';
    sources.querySelector('ul').replaceChildren();
    result.hidden = thread.hidden = true;
    submit.hidden = question.readOnly = save.hidden = false;
    discard.textContent = 'Discard';
    status.textContent = initialStatus;
    question.focus();
  });
})();
