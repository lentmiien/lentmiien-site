(() => {
  const select = document.getElementById('chat5WorkHub');
  if (!select) return;
  const badge = document.getElementById('chat5HubLabel');
  const status = document.getElementById('chat5HubStatus');
  const conversationId = () => document.getElementById('id').textContent.trim();
  const refresh = () => {
    if (badge) badge.textContent = select.value ? ' · ' + select.selectedOptions[0].textContent : '';
  };

  window.chat5WorkHub = () => conversationId() === 'NEW'
    ? { workHubId: select.value, csrfToken: select.dataset.csrf }
    : {};
  select.addEventListener('change', async () => {
    const id = conversationId();
    status.textContent = '';
    if (id === 'NEW') {
      select.dataset.saved = select.value;
      refresh();
      return;
    }

    const workHubId = select.value;
    const previousId = select.dataset.saved;
    const label = select.selectedOptions[0].textContent;
    const prompt = workHubId
      ? `Share all past and future text prompts and replies with everyone in “${label}”?`
      : 'Stop sharing this conversation? Existing reports and knowledge will remain in the hub.';
    if (!window.confirm(prompt)) {
      select.value = previousId;
      return;
    }

    select.disabled = true;
    status.textContent = 'Saving…';
    try {
      const result = await fetch(`/chat5/chat/${encodeURIComponent(id)}/work-hub`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': select.dataset.csrf },
        body: JSON.stringify({ workHubId, previousId }),
      });
      if (result.status === 409) {
        select.value = previousId;
        status.textContent = 'Some messages already belong to a linked conversation. Unlink that conversation first.';
        return;
      }
      if (!result.ok || (await result.json()).workHubId !== workHubId) throw new Error();
      select.dataset.saved = workHubId;
      refresh();
      status.textContent = workHubId ? 'Conversation linked.' : 'Conversation unlinked.';
    } catch {
      select.value = previousId;
      status.textContent = 'Could not verify the change. Reload this chat to check its work hub.';
    } finally {
      select.disabled = false;
    }
  });
  refresh();
})();
