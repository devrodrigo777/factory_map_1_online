import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from './Auth.jsx';
import Icon from './Icons.jsx';
import Modal from './Modal.jsx';
import WorldMap from './WorldMap.jsx';
import { useToast } from './Toast.jsx';

export default function WorldMapButton() {
  const { user, can, selectCompany } = useAuth();
  const nav = useNavigate();
  const toast = useToast();

  const [open, setOpen] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);

  const allowed = can('admin');

  useEffect(() => {
    if (!open || !allowed) return;
    setLoading(true);
    api
      .listCompanyLocations()
      .then((list) => setCompanies(Array.isArray(list) ? list : []))
      .catch((err) => toast(err.message, 'error'))
      .finally(() => setLoading(false));
  }, [open, allowed, toast]);

  if (!allowed) return null;

  const isGlobal = user?.role === 'globaladmin';
  const located = companies.filter((c) => c.map_x != null && c.map_y != null);
  const unlocated = companies.filter((c) => c.map_x == null || c.map_y == null);

  const handleOpenCompanyMap = async (c) => {
    try {
      if (isGlobal) {
        await selectCompany(c.id);
        setOpen(false);
        nav('/');
        window.location.href = '/';
      } else if (c.id === user?.company_id) {
        setOpen(false);
        nav('/');
      } else {
        setOpen(false);
        nav(`/${encodeURIComponent(c.slug)}`);
      }
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <>
      <button
        type="button"
        className="btn icon"
        onClick={() => setOpen(true)}
        aria-label="Mapa Mundi das Unidades"
        title="Mapa Mundi das Unidades"
      >
        <Icon name="globe" />
      </button>

      {open && (
        <Modal title="Mapa Mundi das Unidades" onClose={() => setOpen(false)}>
          <div className="world-modal-body">
            <div className="world-modal-bar">
              <p className="muted" style={{ margin: 0 }}>
                {located.length > 0
                  ? 'Clique em uma unidade marcada no mapa para abrir o mapa interativo dela.'
                  : 'Nenhuma unidade teve sua localização definida no mapa mundi ainda.'}
              </p>
              {isGlobal && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => {
                    setOpen(false);
                    nav('/companies');
                  }}
                >
                  <Icon name="gear" size={14} /> Configurar localizações
                </button>
              )}
            </div>

            {loading ? (
              <div className="center-screen inline" style={{ minHeight: 280 }}>
                <div className="spinner" />
              </div>
            ) : (
              <WorldMap
                companies={companies}
                activeCompanyId={user?.active_company_id || user?.company_id}
                onSelectCompany={handleOpenCompanyMap}
                height={400}
              />
            )}

            {unlocated.length > 0 && (
              <div className="world-unlocated">
                <small className="muted">Unidades sem localização no mapa:</small>
                <div className="world-unlocated-list">
                  {unlocated.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      className="btn small ghost"
                      onClick={() => handleOpenCompanyMap(c)}
                      title={`Abrir mapa de ${c.name}`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
