import { lazy, StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { AppProvider } from './context/app';
import { Layout } from './components/layout';
import { Skeleton } from './components/ui';
import Home from './pages/Home';
import Catalogue from './pages/Catalogue';
import ProductPage from './pages/ProductPage';
import { Cart, Checkout, OrderSuccess, Track, Wishlist } from './pages/Commerce';
import { About, Contact, Custom, NotFound, Policy } from './pages/Info';
import { Account, AuthPage } from './pages/Account';

const AdminLayout = lazy(() => import('./pages/admin/AdminLayout'));
const catalog = () => import('./pages/admin/Catalog');
const sales = () => import('./pages/admin/Sales');
const manage = () => import('./pages/admin/Manage');
const Products = lazy(() => catalog().then((m) => ({ default: m.Products })));
const ProductForm = lazy(() => catalog().then((m) => ({ default: m.ProductForm })));
const Categories = lazy(() => catalog().then((m) => ({ default: m.Categories })));
const Stats = lazy(() => sales().then((m) => ({ default: m.Stats })));
const Orders = lazy(() => sales().then((m) => ({ default: m.Orders })));
const OrderDetail = lazy(() => sales().then((m) => ({ default: m.OrderDetail })));
const Customers = lazy(() => sales().then((m) => ({ default: m.Customers })));
const Inquiries = lazy(() => sales().then((m) => ({ default: m.Inquiries })));
const Media = lazy(() => manage().then((m) => ({ default: m.Media })));
const HomeContent = lazy(() => manage().then((m) => ({ default: m.HomeContent })));
const Discounts = lazy(() => manage().then((m) => ({ default: m.Discounts })));
const Settings = lazy(() => manage().then((m) => ({ default: m.Settings })));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AppProvider>
        <Suspense fallback={<div className="wrap py-10"><Skeleton count={4} /></div>}>
          <Routes>
            <Route element={<Layout />}>
              <Route path="/" element={<Home />} />
              <Route path="/shop" element={<Catalogue />} />
              <Route path="/category/:slug" element={<Catalogue mode="category" />} />
              <Route path="/search" element={<Catalogue mode="search" />} />
              <Route path="/product/:slug" element={<ProductPage />} />
              <Route path="/cart" element={<Cart />} />
              <Route path="/checkout" element={<Checkout />} />
              <Route path="/order-success/:id" element={<OrderSuccess />} />
              <Route path="/custom-furniture" element={<Custom />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
              <Route path="/wishlist" element={<Wishlist />} />
              <Route path="/track-order" element={<Track />} />
              <Route path="/policy/:kind" element={<Policy />} />
              <Route path="/login" element={<AuthPage key="login" mode="login" />} />
              <Route path="/register" element={<AuthPage key="register" mode="register" />} />
              <Route path="/forgot-password" element={<AuthPage key="forgot" mode="forgot" />} />
              <Route path="/reset-password" element={<AuthPage key="reset" mode="reset" />} />
              <Route path="/account" element={<Account />} />
              <Route path="/account/profile" element={<Account view="profile" />} />
              <Route path="/account/orders" element={<Account view="orders" />} />
              <Route path="/account/orders/:id" element={<Account view="order" />} />
              <Route path="/account/addresses" element={<Account view="addresses" />} />
              <Route path="/admin/login" element={<AuthPage key="admin" mode="admin" />} />
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Stats />} />
              <Route path="products" element={<Products />} />
              <Route path="products/new" element={<ProductForm />} />
              <Route path="products/:id/edit" element={<ProductForm />} />
              <Route path="categories" element={<Categories />} />
              <Route path="orders" element={<Orders />} />
              <Route path="orders/:id" element={<OrderDetail />} />
              <Route path="customers" element={<Customers />} />
              <Route path="inquiries" element={<Inquiries />} />
              <Route path="media" element={<Media />} />
              <Route path="content" element={<HomeContent />} />
              <Route path="discounts" element={<Discounts />} />
              <Route path="analytics" element={<Stats key="analytics" analytics />} />
              <Route path="settings" element={<Settings />} />
            </Route>
          </Routes>
        </Suspense>
      </AppProvider>
    </BrowserRouter>
  </StrictMode>,
);
