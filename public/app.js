const API = '/api';
let token = localStorage.getItem('campusToken') || '';
let currentUser = null;
let authMode = 'login';
let dashboardTab = 'listings';

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];

function escapeHTML(value = '') {
  return String(value).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Request failed (${response.status})`);
  return data;
}

function toast(message) {
  const node = $('#toast');
  node.textContent = message;
  node.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => node.classList.remove('show'), 3200);
}

function showPage(name) {
  $$('.page').forEach(page => page.classList.toggle('active', page.id === `${name}Page`));
  $$('.nav-link').forEach(button => button.classList.toggle('active', button.dataset.page === name));
  if (name === 'dashboard') loadDashboard(dashboardTab);
  if (name === 'admin') loadAdmin();
  if (name === 'home') loadItems();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateAccountUI() {
  const area = $('#accountArea');
  if (!currentUser) {
    area.innerHTML = '<button class="button button-dark button-small" id="openAuth">Log in</button>';
    $('#dashboardNav').hidden = true;
    $('#adminNav').hidden = true;
  } else {
    area.innerHTML = `<span class="user-chip">${escapeHTML(currentUser.name.split(' ')[0])}</span><button class="button button-dark button-small" id="logoutButton">Log out</button>`;
    $('#dashboardNav').hidden = false;
    $('#adminNav').hidden = currentUser.role !== 'admin';
  }
}

function openAuth(mode = 'login') {
  authMode = mode;
  $('#authOverlay').hidden = false;
  setAuthMode(mode);
}
function closeAuth() { $('#authOverlay').hidden = true; }
function setAuthMode(mode) {
  authMode = mode;
  const register = mode === 'register';
  $('#authTitle').textContent = register ? 'Create your account' : 'Welcome back';
  $('#authSubtitle').textContent = register ? 'Join your campus community to report and recover items.' : 'Log in to manage your campus reports.';
  $('#nameField').hidden = !register;
  $('#authName').required = register;
  $('#authPassword').autocomplete = register ? 'new-password' : 'current-password';
  $('#authSubmit').textContent = register ? 'Create account' : 'Log in';
  $$('[data-auth-mode]').forEach(button => button.classList.toggle('active', button.dataset.authMode === mode));
}

async function loadItems() {
  const params = new URLSearchParams();
  const q = $('#searchInput')?.value.trim();
  const category = $('#categoryFilter')?.value;
  const location = $('#locationFilter')?.value.trim();
  const type = $('#typeFilter')?.value;
  const sort = $('#sortFilter')?.value || 'newest';
  if (q) params.set('q', q);
  if (category) params.set('category', category);
  if (location) params.set('location', location);
  if (type) params.set('type', type);
  params.set('sort', sort);
  const grid = $('#itemGrid');
  if (!grid) return;
  grid.innerHTML = '<div class="loading-card">Loading campus listings…</div>';
  try {
    const data = await api(`/items?${params.toString()}`);
    $('#resultCount').textContent = `${data.count} listing${data.count === 1 ? '' : 's'} found`;
    if (!data.items.length) {
      grid.innerHTML = '<div class="empty-state"><strong>No matching items yet.</strong><br />Try changing your filters or check back soon.</div>';
      return;
    }
    grid.innerHTML = data.items.map(item => {
      const isOwn = currentUser && item.createdBy && item.createdBy._id === currentUser.id;
      const image = item.imageUrl && /^https?:\/\//i.test(item.imageUrl)
        ? `<img src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.itemName)}" loading="lazy" style="width:100%;height:120px;object-fit:cover;border-radius:8px;margin-top:12px" />` : '';
      const date = new Date(item.itemDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
      return `<article class="item-card">
        <div class="item-card-top"><span class="category-tag">${escapeHTML(item.category)}</span><span class="type-tag ${item.type}">${item.type.toUpperCase()}</span></div>
        ${image}<h3>${escapeHTML(item.itemName)}</h3><p class="item-description">${escapeHTML(item.description)}</p>
        <div class="item-meta"><span>⌖ ${escapeHTML(item.location)}</span><span>◷ ${date}</span></div>
        <div class="item-card-foot"><small>Posted by ${escapeHTML(item.createdBy?.name || 'Campus member')}</small>${item.status !== 'open' ? `<span class="status-tag">${escapeHTML(item.status)}</span>` : isOwn ? '<small>Your listing</small>' : `<button class="text-action" data-claim-item="${item._id}">This is mine ↗</button>`}</div>
      </article>`;
    }).join('');
  } catch (error) {
    grid.innerHTML = `<div class="empty-state">${escapeHTML(error.message)}<br />Check that the server and database are running.</div>`;
  }
}

async function createClaim(itemId) {
  if (!currentUser) { openAuth('login'); toast('Log in before submitting a claim.'); return; }
  const message = window.prompt('Describe a unique detail that helps verify this item is yours (at least 10 characters):');
  if (message === null) return;
  const contactInfo = window.prompt('Enter your email address or phone number so the owner can contact you:');
  if (contactInfo === null) return;
  try {
    await api('/claims', { method: 'POST', body: JSON.stringify({ itemId, message, contactInfo }) });
    toast('Your claim was submitted.');
    loadItems();
  } catch (error) { toast(error.message); }
}

async function submitAuth(event) {
  event.preventDefault();
  const payload = { email: $('#authEmail').value.trim(), password: $('#authPassword').value };
  if (authMode === 'register') payload.name = $('#authName').value.trim();
  try {
    const data = await api(`/auth/${authMode}`, { method: 'POST', body: JSON.stringify(payload) });
    token = data.token;
    currentUser = data.user;
    localStorage.setItem('campusToken', token);
    updateAccountUI();
    closeAuth();
    $('#authForm').reset();
    toast(data.message);
    if (currentUser.role === 'admin') showPage('admin'); else showPage('home');
  } catch (error) { toast(error.message); }
}

async function logout() {
  token = '';
  currentUser = null;
  localStorage.removeItem('campusToken');
  updateAccountUI();
  toast('You have been logged out.');
  showPage('home');
}

async function submitItem(event) {
  event.preventDefault();
  if (!currentUser) { openAuth('login'); toast('Please log in to publish a report.'); return; }
  const body = {
    type: $('#itemType').value,
    itemName: $('#itemName').value.trim(),
    category: $('#itemCategory').value,
    itemDate: $('#itemDate').value,
    location: $('#itemLocation').value.trim(),
    description: $('#itemDescription').value.trim(),
    imageUrl: $('#itemImage').value.trim()
  };
  try {
    await api('/items', { method: 'POST', body: JSON.stringify(body) });
    $('#itemForm').reset();
    toast('Your item report is now live.');
    showPage('home');
  } catch (error) { toast(error.message); }
}

function statusPill(status) { return `<span class="status-tag ${escapeHTML(status)}">${escapeHTML(status)}</span>`; }

async function loadDashboard(tab = dashboardTab) {
  if (!currentUser) { openAuth('login'); return; }
  dashboardTab = tab;
  $$('[data-dashboard-tab]').forEach(button => button.classList.toggle('active', button.dataset.dashboardTab === tab));
  const target = $('#dashboardContent');
  target.innerHTML = '<div class="loading-card">Loading your dashboard…</div>';
  try {
    if (tab === 'listings') {
      const data = await api('/items?q=');
      const mine = data.items.filter(item => item.createdBy && item.createdBy._id === currentUser.id);
      target.innerHTML = mine.length ? mine.map(item => `<div class="dashboard-row"><div><h3>${escapeHTML(item.itemName)} <span class="type-tag ${item.type}">${item.type.toUpperCase()}</span></h3><p>${escapeHTML(item.location)} · ${new Date(item.itemDate).toLocaleDateString('en-IN')} · ${statusPill(item.status)}</p></div><div class="row-actions">${item.status !== 'recovered' ? `<button class="mini-button" data-mark-recovered="${item._id}">Mark recovered</button>` : ''}<button class="mini-button danger" data-delete-item="${item._id}">Delete</button></div></div>`).join('') : '<div class="empty-state">You have not posted any listings yet.</div>';
    } else {
      const endpoint = tab === 'claims' ? '/claims/mine' : '/claims/received';
      const data = await api(endpoint);
      if (!data.claims.length) {
        target.innerHTML = `<div class="empty-state">${tab === 'claims' ? 'You have not submitted any claims yet.' : 'No one has claimed your listings yet.'}</div>`;
      } else {
        target.innerHTML = data.claims.map(claim => {
          const itemName = claim.item?.itemName || 'Deleted item';
          const person = tab === 'received' ? claim.claimant?.name : 'Your claim';
          const detail = tab === 'received' ? `${escapeHTML(claim.claimant?.email || '')} · ${escapeHTML(claim.contactInfo)}` : escapeHTML(claim.contactInfo);
          const actions = tab === 'received' && claim.status === 'pending' ? `<button class="mini-button" data-review="approved" data-claim="${claim._id}">Approve</button><button class="mini-button danger" data-review="rejected" data-claim="${claim._id}">Reject</button>` : '';
          return `<div class="claim-row"><div><h3>${escapeHTML(itemName)} · ${escapeHTML(person || '')}</h3><p>${escapeHTML(claim.message)}<br />${detail}</p><p style="margin-top:7px">${statusPill(claim.status)} <span style="margin-left:7px">${new Date(claim.createdAt).toLocaleDateString('en-IN')}</span></p></div><div class="row-actions">${actions}</div></div>`;
        }).join('');
      }
    }
  } catch (error) { target.innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`; }
}

async function loadAdmin() {
  if (!currentUser || currentUser.role !== 'admin') { showPage('home'); return; }
  try {
    const data = await api('/admin/stats');
    const stats = [
      ['Student accounts', data.stats.users], ['Total listings', data.stats.items],
      ['Lost reports', data.stats.lost], ['Found reports', data.stats.found],
      ['Open listings', data.stats.open], ['Total claims', data.stats.claims],
      ['Pending claims', data.stats.pendingClaims], ['Recovered items', data.stats.recovered]
    ];
    $('#statsGrid').innerHTML = stats.map(([label, value]) => `<div class="stat-card"><span>${label}</span><strong>${value}</strong></div>`).join('');
    const itemData = await api('/items?sort=newest');
    $('#adminListings').innerHTML = itemData.items.length ? itemData.items.map(item => `<div class="dashboard-row"><div><h3>${escapeHTML(item.itemName)} <span class="type-tag ${item.type}">${item.type.toUpperCase()}</span></h3><p>${escapeHTML(item.location)} · ${escapeHTML(item.createdBy?.name || 'Campus member')} · ${statusPill(item.status)}</p></div><div class="row-actions"><select aria-label="Change item status" id="adminStatus-${item._id}" style="border:1px solid #e6ebe5;border-radius:7px;padding:7px;font-size:10px"><option value="open" ${item.status === 'open' ? 'selected' : ''}>Open</option><option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>Claimed</option><option value="recovered" ${item.status === 'recovered' ? 'selected' : ''}>Recovered</option></select><button class="mini-button" data-admin-save-status="${item._id}">Save status</button><button class="mini-button danger" data-admin-delete="${item._id}">Delete</button></div></div>`).join('') : '<div class="empty-state">There are no item listings yet.</div>';
    const claimsData = await api('/claims/received');
    $('#adminClaims').innerHTML = claimsData.claims.length ? claimsData.claims.map(claim => `<div class="claim-row"><div><h3>${escapeHTML(claim.item?.itemName || 'Deleted item')} · ${escapeHTML(claim.claimant?.name || 'Student')}</h3><p>${escapeHTML(claim.message)}<br />${escapeHTML(claim.claimant?.email || '')} · ${escapeHTML(claim.contactInfo)}</p><p style="margin-top:7px">${statusPill(claim.status)}</p></div><div class="row-actions">${claim.status === 'pending' ? `<button class="mini-button" data-review="approved" data-claim="${claim._id}">Approve</button><button class="mini-button danger" data-review="rejected" data-claim="${claim._id}">Reject</button>` : ''}</div></div>`).join('') : '<div class="empty-state">There are no claim requests yet.</div>';
  } catch (error) {
    $('#statsGrid').innerHTML = `<div class="empty-state">${escapeHTML(error.message)}</div>`;
  }
}

async function reviewClaim(claimId, status, refreshPage) {
  try {
    await api(`/claims/${claimId}/review`, { method: 'PATCH', body: JSON.stringify({ status }) });
    toast(`Claim ${status}.`);
    if (refreshPage === 'admin') loadAdmin(); else loadDashboard('received');
  } catch (error) { toast(error.message); }
}

async function handlePageAction(event) {
  const pageButton = event.target.closest('[data-page]');
  if (pageButton) { const page = pageButton.dataset.page; if (page === 'report' && !currentUser) { openAuth('login'); toast('Log in before publishing a report.'); return; } showPage(page); return; }
  const claimButton = event.target.closest('[data-claim-item]');
  if (claimButton) return createClaim(claimButton.dataset.claimItem);
  const recoveredButton = event.target.closest('[data-mark-recovered]');
  if (recoveredButton) {
    try { await api(`/items/${recoveredButton.dataset.markRecovered}`, { method: 'PUT', body: JSON.stringify({ status: 'recovered' }) }); toast('Item marked as recovered.'); loadDashboard('listings'); }
    catch (error) { toast(error.message); }
    return;
  }
  const deleteButton = event.target.closest('[data-delete-item]');
  if (deleteButton) {
    if (!confirm('Delete this listing and its related claims?')) return;
    try { await api(`/items/${deleteButton.dataset.deleteItem}`, { method: 'DELETE' }); toast('Listing deleted.'); loadDashboard('listings'); }
    catch (error) { toast(error.message); }
    return;
  }
  const adminStatusButton = event.target.closest('[data-admin-save-status]');
  if (adminStatusButton) {
    const itemId = adminStatusButton.dataset.adminSaveStatus;
    const status = $(`#adminStatus-${itemId}`).value;
    try { await api(`/items/${itemId}`, { method: 'PUT', body: JSON.stringify({ status }) }); toast('Listing status updated.'); loadAdmin(); }
    catch (error) { toast(error.message); }
    return;
  }
  const adminDeleteButton = event.target.closest('[data-admin-delete]');
  if (adminDeleteButton) {
    if (!confirm('Delete this listing and its related claims?')) return;
    try { await api(`/items/${adminDeleteButton.dataset.adminDelete}`, { method: 'DELETE' }); toast('Listing deleted.'); loadAdmin(); }
    catch (error) { toast(error.message); }
    return;
  }
  const reviewButton = event.target.closest('[data-review]');
  if (reviewButton) {
    const activePage = $('#adminPage').classList.contains('active') ? 'admin' : 'dashboard';
    reviewClaim(reviewButton.dataset.claim, reviewButton.dataset.review, activePage);
  }
}

async function init() {
  updateAccountUI();
  if (token) {
    try {
      const data = await api('/auth/me');
      currentUser = data.user;
      updateAccountUI();
    } catch (_error) {
      token = '';
      currentUser = null;
      localStorage.removeItem('campusToken');
      updateAccountUI();
    }
  }
  loadItems();
  $('#itemDate').value = new Date().toISOString().slice(0, 10);
}

// Event listeners are delegated for dynamic cards and dashboard rows.
document.addEventListener('click', handlePageAction);
document.addEventListener('click', event => {
  if (event.target.id === 'openAuth') openAuth('login');
  if (event.target.id === 'logoutButton') logout();
  if (event.target.id === 'closeAuth' || event.target.id === 'authOverlay') closeAuth();
  const authModeButton = event.target.closest('[data-auth-mode]');
  if (authModeButton) setAuthMode(authModeButton.dataset.authMode);
  const tabButton = event.target.closest('[data-dashboard-tab]');
  if (tabButton) loadDashboard(tabButton.dataset.dashboardTab);
  if (event.target.id === 'clearFilters') {
    $('#searchInput').value = ''; $('#locationFilter').value = ''; $('#categoryFilter').value = ''; $('#typeFilter').value = ''; $('#sortFilter').value = 'newest'; loadItems();
  }
});
$('#authForm').addEventListener('submit', submitAuth);
$('#itemForm').addEventListener('submit', submitItem);
$('#filterForm').addEventListener('submit', event => { event.preventDefault(); loadItems(); });
init();
