const state = { properties: [], tenants: [], leases: [], payments: [] };
let currentView = 'dashboard';

const titles = { dashboard: 'Dashboard', properties: 'Properties', tenants: 'Tenants', leases: 'Leases', payments: 'Payments' };
const money = (value) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(value || 0));

async function api(path, options) {
  const response = await fetch(path, {
    ...options,
    headers: options?.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || 'Request failed');
  }
  return response.status === 204 ? null : response.json();
}

function table(containerId, columns, rows) {
  const container = document.getElementById(containerId);
  if (!rows.length) {
    container.innerHTML = '<div class="empty">No records yet.</div>';
    return;
  }
  container.innerHTML = `<table><thead><tr>${columns.map((column) => `<th>${column.label}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${columns.map((column) =>
      `<td>${column.render ? column.render(row) : (row[column.key] ?? '-')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function render() {
  table('dashboard-properties', [
    { label: 'Property', key: 'name' }, { label: 'Address', key: 'address' },
    { label: 'Monthly Rent', key: 'rent', render: (row) => money(row.rent) },
    { label: 'Units', key: 'unit_count' },
    { label: 'Status', key: 'status', render: (row) => `<span class="status">${row.status}</span>` },
  ], state.properties);
  table('properties-table', [
    { label: 'Property', key: 'name' }, { label: 'Address', key: 'address' },
    { label: 'Units', key: 'unit_count' },
    { label: 'Monthly Rent', key: 'rent', render: (row) => money(row.rent) },
    { label: 'Status', key: 'status', render: (row) => `<span class="status">${row.status}</span>` },
  ], state.properties);
  table('tenants-table', [
    { label: 'Name', key: 'name' }, { label: 'Email', key: 'email' }, { label: 'Phone', key: 'phone' },
  ], state.tenants);
  table('leases-table', [
    { label: 'Property', key: 'property_name' }, { label: 'Tenant', key: 'tenant_name' },
    { label: 'Start', key: 'start_date', render: (row) => String(row.start_date).slice(0, 10) },
    { label: 'End', key: 'end_date', render: (row) => String(row.end_date).slice(0, 10) },
    { label: 'Rent', key: 'monthly_rent', render: (row) => money(row.monthly_rent) },
    { label: 'Status', key: 'status', render: (row) => `<span class="status">${row.status}</span>` },
  ], state.leases);
  table('payments-table', [
    { label: 'Tenant', key: 'tenant_name' }, { label: 'Property', key: 'property_name' },
    { label: 'Amount', key: 'amount', render: (row) => money(row.amount) },
    { label: 'Date', key: 'payment_date', render: (row) => String(row.payment_date).slice(0, 10) },
    { label: 'Status', key: 'status', render: (row) => `<span class="status">${row.status}</span>` },
  ], state.payments);

  document.getElementById('property-count').textContent = state.properties.length;
  document.getElementById('tenant-count').textContent = state.tenants.length;
  document.getElementById('lease-count').textContent = state.leases.filter((lease) => lease.status === 'active').length;
  document.getElementById('payment-total').textContent =
    money(state.payments.reduce((sum, payment) => sum + Number(payment.amount), 0));
}

async function loadData() {
  try {
    const [properties, tenants, leases, payments] = await Promise.all([
      api('/api/properties'), api('/api/tenants'), api('/api/leases'), api('/api/payments'),
    ]);
    Object.assign(state, { properties, tenants, leases, payments });
    render();
  } catch (error) {
    document.querySelector('.view.active').innerHTML =
      `<div class="panel empty">${error.message}. Initialize PostgreSQL and run npm run db:init.</div>`;
  }
}

function setView(view) {
  currentView = view;
  document.querySelectorAll('.nav-item').forEach((item) => item.classList.toggle('active', item.dataset.view === view));
  document.querySelectorAll('.view').forEach((section) => section.classList.toggle('active', section.id === `${view}-view`));
  document.getElementById('page-title').textContent = titles[view];
  document.getElementById('add-button').textContent =
    view === 'dashboard' || view === 'properties' ? '+ Add Property'
    : view === 'tenants' ? '+ Add Tenant'
    : view === 'leases' ? '+ Add Lease'
    : '+ Add Payment';
}

document.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', () => setView(item.dataset.view)));

const dialog = document.getElementById('record-dialog');
const form = document.getElementById('record-form');

function input(name, label, type = 'text') {
  return `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" required /></div>`;
}
function select(name, label, options) {
  return `<div class="field"><label for="${name}">${label}</label><select id="${name}" name="${name}" required>
    ${options.map((option) => `<option value="${option.value}">${option.label}</option>`).join('')}</select></div>`;
}

function openForm() {
  const fields = document.getElementById('form-fields');
  document.getElementById('dialog-title').textContent = `Add ${titles[currentView].replace(/s$/, '')}`;
  if (currentView === 'dashboard' || currentView === 'properties') {
    fields.innerHTML = input('name', 'Property Name') + input('address', 'Address') +
      input('unit_count', 'Unit Count', 'number') + input('rent', 'Monthly Rent', 'number');
  } else if (currentView === 'tenants') {
    fields.innerHTML = input('name', 'Full Name') + input('email', 'Email', 'email') + input('phone', 'Phone');
  } else if (currentView === 'leases') {
    fields.innerHTML =
      select('property_id', 'Property', state.properties.map((item) => ({ value: item.id, label: item.name }))) +
      select('tenant_id', 'Tenant', state.tenants.map((item) => ({ value: item.id, label: item.name }))) +
      input('start_date', 'Start Date', 'date') + input('end_date', 'End Date', 'date') +
      input('monthly_rent', 'Monthly Rent', 'number');
  } else {
    fields.innerHTML =
      select('lease_id', 'Lease', state.leases.map((item) => ({
        value: item.id, label: `${item.tenant_name} - ${item.property_name}`,
      }))) + input('amount', 'Amount', 'number') + input('payment_date', 'Payment Date', 'date');
  }
  dialog.showModal();
}

document.getElementById('add-button').addEventListener('click', openForm);
document.getElementById('close-dialog').addEventListener('click', () => dialog.close());

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const endpoint = currentView === 'dashboard' || currentView === 'properties' ? 'properties' : currentView;
  const values = Object.fromEntries(new FormData(form).entries());
  try {
    await api(`/api/${endpoint}`, { method: 'POST', body: JSON.stringify(values) });
    dialog.close();
    form.reset();
    await loadData();
  } catch (error) {
    alert(error.message);
  }
});

loadData();
