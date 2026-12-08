import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import { RutaPrivada, SoloInvitados } from './components/RutaPrivada';
import HomeView from './views/HomeView';
import CatalogView from './views/CatalogView';
import ProductDetailView from './views/ProductDetailView';
import AboutView from './views/AboutView';
import NotFoundView from './views/NotFoundView';
import CarritoView from './views/CarritoView';
import DeseosView from './views/DeseosView';
import CitasView from './views/CitasView';
import LoginView from './views/LoginView';
import RegistroView from './views/RegistroView';
import PerfilView from './views/PerfilView';
import CheckoutView from './views/CheckoutView';
import PagarPedidoView from './views/PagarPedidoView';
import PagoResultadoView from './views/PagoResultadoView';
import MisPedidosView from './views/MisPedidosView';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Vistas públicas */}
        <Route index element={<HomeView />} />
        <Route path="catalogo" element={<CatalogView />} />
        <Route path="producto/:id" element={<ProductDetailView />} />
        <Route path="nosotros" element={<AboutView />} />
        <Route path="carrito" element={<CarritoView />} />
        <Route path="lista-deseos" element={<DeseosView />} />
        <Route path="citas" element={<CitasView />} />

        {/* Solo sin sesión */}
        <Route element={<SoloInvitados />}>
          <Route path="login" element={<LoginView />} />
          <Route path="registro" element={<RegistroView />} />
        </Route>

        {/* Vistas privadas (Route Guard + token Sanctum) */}
        <Route element={<RutaPrivada />}>
          <Route path="mi-cuenta" element={<PerfilView />} />
          <Route path="mis-pedidos" element={<MisPedidosView />} />
          <Route path="checkout" element={<CheckoutView />} />
          <Route path="pagar/:id" element={<PagarPedidoView />} />
          <Route path="pago/resultado" element={<PagoResultadoView />} />
        </Route>

        <Route path="*" element={<NotFoundView />} />
      </Route>
    </Routes>
  );
}
