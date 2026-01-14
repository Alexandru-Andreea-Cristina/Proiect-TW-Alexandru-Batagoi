import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import axios from 'axios';
import 'bootstrap/dist/css/bootstrap.min.css';
import './App.css';

// Pagini (le vom crea imediat)
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Sessions from './pages/Sessions';
import MyRequests from './pages/MyRequests';

// Configurează axios pentru backend
axios.defaults.baseURL = 'http://localhost:5000/api';

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Verifică dacă există token salvat
    const token = localStorage.getItem('token');
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      
      // Verifică token-ul cu backend-ul
      axios.get('/verify')
        .then(response => {
          setUser(response.data.user);
        })
        .catch(() => {
          // Token invalid, șterge-l
          localStorage.removeItem('token');
          delete axios.defaults.headers.common['Authorization'];
        })
        .finally(() => {
          setLoading(false);
        });
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = (data) => {
    localStorage.setItem('token', data.token);
    axios.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    setUser(data.user);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    delete axios.defaults.headers.common['Authorization'];
    setUser(null);
  };

  // Afișează loading spinner în timp ce verifică autentificarea
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <h5 className="ms-3">Loading application...</h5>
      </div>
    );
  }

  return (
    <Router>
      {/* Navbar */}
      <nav className="navbar navbar-expand-lg navbar-dark bg-primary">
        <div className="container">
          <Link className="navbar-brand" to="/">
            🎓 Disertație App
          </Link>
          
          {user && (
            <div className="navbar-nav ms-auto align-items-center">
              <span className="nav-link me-3">
                👋 Bună, <strong>{user.name}</strong>
              </span>
              <div className="navbar-nav">
                <Link className="nav-link" to="/">Dashboard</Link>
                <Link className="nav-link" to="/sessions">Sesiuni</Link>
                <Link className="nav-link" to="/my-requests">Cererile mele</Link>
                <button 
                  className="btn btn-outline-light btn-sm ms-2"
                  onClick={handleLogout}
                >
                  Logout
                </button>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Conținut principal */}
      <main className="container mt-4">
        <Routes>
          <Route path="/login" element={
            !user ? <Login onLogin={handleLogin} /> : <Navigate to="/" />
          } />
          <Route path="/register" element={
            !user ? <Register /> : <Navigate to="/" />
          } />
          <Route path="/" element={
            user ? <Dashboard user={user} /> : <Navigate to="/login" />
          } />
          <Route path="/sessions" element={
            user ? <Sessions user={user} /> : <Navigate to="/login" />
          } />
          <Route path="/my-requests" element={
            user ? <MyRequests user={user} /> : <Navigate to="/login" />
          } />
        </Routes>
      </main>
    </Router>
  );
}

export default App;