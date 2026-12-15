import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../components/Auth.jsx';
import Shell from '../components/Shell.jsx';
import Modal from '../components/Modal.jsx';
import Icon from '../components/Icons.jsx';
import { useToast } from '../components/Toast.jsx';
import { useConfirm } from '../components/ConfirmModal.jsx';
import { useTranslation } from '../i18n/I18nContext.jsx';
import { ROLE_HELP, ROLE_NAMES, formatDateTime } from '../format.js';

const ALL_COMPANIES = 'all';
const readCompanyFilter = (storageKey) => {
  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return [ALL_COMPANIES];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [ALL_COMPANIES];
    if (parsed.includes(ALL_COMPANIES)) return [ALL_COMPANIES];
    const ids = parsed.filter((id) => typeof id === 'string' || typeof id === 'number').map(String);
    return ids.length ? ids : [ALL_COMPANIES];
  } catch {
    return [ALL_COMPANIES];
  }
};

export default function Users() {
  const toast = useToast();
  const confirm = useConfirm();
  const { t } = useTranslation();
  const { user: me, config, refresh } = useAuth();
  const companyFilterStorageKey = `users_company_filter_${me.id}`;
  const [users, setUsers] = useState(null);
  const [companies, setCompanies] = useState(null);
  const [selectedCompanyIds, setSelectedCompanyIds] = useState(() => readCompanyFilter(companyFilterStorageKey));
  const [audit, setAudit] = useState([]);
  const [editing, setEditing] = useState(null); // novo: {} | existente
  const fail = useCallback((e) => toast(e.message, 'error'), [toast]);
  const currentCompanyId = config.company?.id ?? me.company_id;
  const currentCompanyName = config.company?.name ?? me.company_name;

  const load = useCallback(() => {
    api.listUsers().then(setUsers).catch(fail);
    api.audit().then(setAudit).catch(fail);
  }, [fail]);
  useEffect(load, [load]);

  useEffect(() => {
    if (me.role === 'globaladmin') {
      api.listCompanies().then(setCompanies).catch((e) => {
        setCompanies([]);
        fail(e);
      });
    } else {
      setCompanies(currentCompanyId ? [{ id: currentCompanyId, name: currentCompanyName }] : []);
    }
  }, [currentCompanyId, currentCompanyName, fail, me.role]);

  useEffect(() => {
    if (companies === null) return;
    setSelectedCompanyIds((selected) => {
      if (selected.includes(ALL_COMPANIES)) return [ALL_COMPANIES];
      const validIds = selected.filter((id) => companies.some((company) => String(company.id) === id));
      return validIds.length ? validIds : [ALL_COMPANIES];
    });
  }, [companies]);

  useEffect(() => {
    try {
      localStorage.setItem(companyFilterStorageKey, JSON.stringify(selectedCompanyIds));
    } catch (e) {
      fail(new Error(`Não foi possível salvar o filtro de empresas: ${e.message}`));
    }
  }, [companyFilterStorageKey, fail, selectedCompanyIds]);

  const selectCompanyFilter = (id, checked) => {
    setSelectedCompanyIds((selected) => {
      if (id === ALL_COMPANIES) return [ALL_COMPANIES];
      const current = selected.filter((selectedId) => selectedId !== ALL_COMPANIES);
      const next = checked
        ? [...current, id]
        : current.filter((selectedId) => selectedId !== id);
      return next.length ? next : [ALL_COMPANIES];
    });
  };

  const showAllCompanies = selectedCompanyIds.includes(ALL_COMPANIES);
  const selectedCompanySet = new Set(selectedCompanyIds);
  const userGroups = new Map();
  (companies || [])
    .filter((company) => showAllCompanies || selectedCompanySet.has(String(company.id)))
    .forEach((company) => userGroups.set(String(company.id), { company, users: [] }));
  (users || []).forEach((u) => {
    const companyId = u.company_id == null ? 'none' : String(u.company_id);
    if (!showAllCompanies && !selectedCompanySet.has(companyId)) return;
    if (!userGroups.has(companyId)) {
      userGroups.set(companyId, {
        company: { id: companyId, name: u.company_name || (companyId === 'none' ? 'Sem empresa' : 'Empresa') },
        users: [],
      });
    }
    userGroups.get(companyId).users.push(u);
  });

  const patch = async (u, body) => { try { await api.patchUser(u.id, body); load(); } catch (e) { fail(e); load(); } };
  const remove = async (u) => {
    const ok = await confirm({
      title: 'Excluir usuário',
      message: `Excluir o usuário "${u.name}"? Os registros feitos por ele continuam no histórico.`,
      confirmText: 'Excluir usuário',
      danger: true,
    });
    if (!ok) return;
    try { await api.deleteUser(u.id); load(); } catch (e) { fail(e); }
  };
  const togglePublic = async (enabled) => {
    try { await api.setPublicView(enabled); refresh(); toast(enabled ? 'Visão pública ligada.' : 'Visão pública desligada.'); } catch (e) { fail(e); }
  };

  return (
    <Shell title={t('users.title', 'Usuários e acesso')} actions={<button className="btn primary" onClick={() => setEditing({})}><Icon name="plus" /> {t('users.new_user', 'Novo usuário')}</button>}>
      <div className="page narrow">
        <section className="card">
          <h2>Perfis de acesso</h2>
          <dl className="role-help">
            {Object.keys(ROLE_NAMES).map((r) => (<div key={r}><dt>{ROLE_NAMES[r]}</dt><dd>{ROLE_HELP[r]}</dd></div>))}
          </dl>
        </section>

        <section className="card">
          <h2>{t('users.title', 'Usuários')}</h2>
          <div className="stack" style={{ gap: 8, marginBottom: 16 }}>
            <strong>Filtrar por planta / empresa</strong>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 16px' }}>
              <label className="check">
                <input type="checkbox" checked={showAllCompanies} onChange={() => selectCompanyFilter(ALL_COMPANIES, true)} />
                Todos
              </label>
              {companies?.map((company) => (
                <label className="check" key={company.id}>
                  <input
                    type="checkbox"
                    checked={selectedCompanySet.has(String(company.id))}
                    onChange={(e) => selectCompanyFilter(String(company.id), e.target.checked)}
                  />
                  {company.name}
                </label>
              ))}
              {companies === null && <span className="muted">Carregando plantas…</span>}
            </div>
          </div>
          {Array.from(userGroups.values()).map(({ company, users: companyUsers }) => (
            <section key={company.id} className="card" style={{ marginBottom: 16 }}>
              <h3>{company.name}</h3>
              <div className="table-wrap">
                <table className="table">
                  <thead><tr><th>{t('users.col_name', 'Nome')}</th><th>{t('users.col_login', 'Login')}</th><th>{t('users.col_role', 'Perfil')}</th><th>{t('users.col_active', 'Ativo')}</th><th>{t('users.col_last_access', 'Último acesso')}</th><th /></tr></thead>
                  <tbody>
                    {companyUsers.map((u) => (
                      <tr key={u.id} className={u.active ? '' : 'dim'}>
                        <td><strong>{u.name}</strong>{u.id === me.id && <span className="badge off you">{t('users.you_badge', 'você')}</span>}</td>
                        <td>{u.username}</td>
                        <td>
                          <select value={u.role} onChange={(e) => patch(u, { role: e.target.value })} aria-label={`Perfil de ${u.name}`}>
                            {Object.entries(ROLE_NAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                          </select>
                        </td>
                        <td><input type="checkbox" checked={u.active} onChange={(e) => patch(u, { active: e.target.checked })} aria-label={`${u.name} ativo`} /></td>
                        <td>{formatDateTime(u.last_login_at)}</td>
                        <td className="row-actions">
                          <button className="btn" onClick={() => setEditing(u)}>Editar</button>
                          <button className="btn icon ghost danger" onClick={() => remove(u)} aria-label={t('common.delete', 'Excluir usuário')}><Icon name="trash" /></button>
                        </td>
                      </tr>
                    ))}
                    {companyUsers.length === 0 && <tr><td colSpan="6" className="empty-cell">Nenhum usuário nesta planta.</td></tr>}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
          {users && userGroups.size === 0 && <p className="empty-cell">Nenhum usuário para as plantas selecionadas.</p>}
        </section>

        <section className="card">
          <h2>{t('users.public_view_title', 'Tela do mapa sem login')}</h2>
          <p className="muted">
            {t('users.public_view_desc', 'Para TVs e quiosques no chão de fábrica: permite ver o mapa, os cadeados e os bloqueios por área sem entrar, somente leitura. Dashboard, registros e todo o restante continuam exigindo login.')}
          </p>
          <label className="check">
            <input type="checkbox" checked={!!config.public_view} onChange={(e) => togglePublic(e.target.checked)} />
            {t('users.allow_public_view', 'Permitir visualização do mapa sem login')}
          </label>
        </section>

        <section className="card">
          <h2>{t('users.activity_log_title', 'Registro de atividades')}</h2>
          <p className="muted">{t('users.activity_log_desc', 'Últimas 200 ações: quem fez, o quê e quando.')}</p>
          <div className="table-wrap tall">
            <table className="table">
              <thead><tr><th>Quando</th><th>Usuário</th><th>Ação</th></tr></thead>
              <tbody>
                {audit.map((a) => (<tr key={a.id}><td>{formatDateTime(a.at)}</td><td>{a.user_name || '—'}</td><td>{a.action}</td></tr>))}
                {audit.length === 0 && <tr><td colSpan="3" className="empty-cell">Nada registrado ainda.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {editing && <UserForm initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </Shell>
  );
}

function UserForm({ initial, onClose, onSaved }) {
  const toast = useToast();
  const { user, config } = useAuth();
  const isNew = !initial.id;
  const currentCompanyId = config.company?.id ?? user.active_company_id ?? user.company_id;
  const currentCompanyName = config.company?.name ?? user.active_company_name ?? user.company_name;
  const [companies, setCompanies] = useState([]);
  const [f, setF] = useState({
    name: initial.name ?? '',
    username: initial.username ?? '',
    role: initial.role ?? 'viewer',
    password: '',
    company_id: isNew
      ? (currentCompanyId ? String(currentCompanyId) : '')
      : (initial.company_id == null ? '' : String(initial.company_id)),
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    if (user.role === 'globaladmin') {
      api.listCompanies().then(setCompanies).catch((e) => toast(e.message, 'error'));
    }
  }, [toast, user.role]);

  const companyOptions = user.role === 'globaladmin'
    ? companies.filter((company) => isNew ? company.active : (company.active || String(company.id) === f.company_id))
    : [{ id: currentCompanyId, name: currentCompanyName }].filter((company) => company.id);
  const selectedCompanyId = isNew ? currentCompanyId : initial.company_id;
  const selectedCompanyName = isNew ? currentCompanyName : initial.company_name;
  if (selectedCompanyId && !companyOptions.some((company) => String(company.id) === String(selectedCompanyId))) {
    companyOptions.unshift({ id: selectedCompanyId, name: selectedCompanyName || 'Empresa atual' });
  }
  const roleOptions = Object.entries(ROLE_NAMES).filter(([role]) => user.role === 'globaladmin' || role !== 'globaladmin' || initial.role === role);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (isNew) {
        await api.createUser({ ...f, company_id: f.company_id ? Number(f.company_id) : null });
      } else {
        const body = { name: f.name, username: f.username };
        if (f.role !== initial.role) body.role = f.role;
        if (user.role === 'globaladmin') body.company_id = f.company_id ? Number(f.company_id) : null;
        if (f.password) body.password = f.password;
        await api.patchUser(initial.id, body);
      }
      toast(isNew ? 'Usuário criado.' : 'Usuário atualizado.');
      onSaved();
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  const passwordInvalid = isNew ? f.password.length < 8 : (f.password.length > 0 && f.password.length < 8);

  return (
    <Modal title={isNew ? 'Novo usuário' : `Editar usuário: ${initial.name}`} onClose={onClose}
      footer={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="submit" form="user-form" className="btn primary" disabled={busy || passwordInvalid || !f.name.trim() || !f.username.trim() || (!f.company_id && f.role !== 'globaladmin')}>Salvar</button></>}>
      <form id="user-form" className="stack" onSubmit={save}>
        <label className="field">Nome<input value={f.name} onChange={set('name')} autoFocus /></label>
        <label className="field">Login
          <input value={f.username} onChange={set('username')} autoCapitalize="none" autoComplete="username" required pattern="[A-Za-z0-9._-]{3,32}" />
          <small>3 a 32 caracteres: letras, números, ponto, hífen ou sublinhado.</small>
        </label>
        <label className="field">Perfil
          <select value={f.role} onChange={set('role')}>{roleOptions.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <small>{ROLE_HELP[f.role]}</small>
        </label>
        <label className="field">Empresa
          <select value={f.company_id} onChange={set('company_id')} disabled={user.role !== 'globaladmin'}>
            {user.role === 'globaladmin' && <option value="">Sem empresa</option>}
            {companyOptions.map((company) => <option key={company.id} value={company.id}>{company.name}</option>)}
          </select>
        </label>
        <label className="field">{isNew ? 'Senha inicial (mín. 8 caracteres)' : 'Nova senha (opcional, mín. 8 caracteres)'}
          <input type="password" value={f.password} onChange={set('password')} autoComplete="new-password" required={isNew} minLength={8} />
        </label>
      </form>
    </Modal>
  );
}
