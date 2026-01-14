import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Button, Card, Alert, Modal, Form, 
  Container, Badge, Row, Col, Spinner 
} from 'react-bootstrap';

function Sessions({ user }) {
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [newSession, setNewSession] = useState({
    start_date: '',
    end_date: '',
    max_students: 5
  });

  // Funcție pentru a încărca sesiunile din backend
  const fetchSessions = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/sessions');
      setSessions(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load sessions. Please try again later.');
      console.error('Error fetching sessions:', err);
    } finally {
      setLoading(false);
    }
  };

  // Încarcă sesiunile când componenta se mount-ează
  useEffect(() => {
    fetchSessions();
  }, []);

  // Creează o sesiune nouă (doar pentru profesori)
  const handleCreateSession = async (e) => {
    e.preventDefault();
    try {
      await axios.post('/sessions', newSession);
      setShowModal(false);
      setNewSession({ start_date: '', end_date: '', max_students: 5 });
      fetchSessions(); // Reîncarcă lista de sesiuni
      alert('✅ Session created successfully!');
    } catch (err) {
      alert(err.response?.data?.error || '❌ Failed to create session');
    }
  };

  // Studentul aplică la o sesiune
  const handleApply = async (sessionId) => {
    if (!window.confirm('Are you sure you want to apply to this session?')) {
      return;
    }
    
    try {
      await axios.post('/requests', { session_id: sessionId });
      alert('✅ Application submitted successfully!');
      fetchSessions(); // Reîncarcă sesiunile
    } catch (err) {
      alert(err.response?.data?.error || '❌ Failed to apply');
    }
  };

  // Formatează data pentru afișare
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('ro-RO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Verifică dacă sesiunea este activă acum
  const isSessionActive = (session) => {
    const now = new Date();
    const start = new Date(session.start_date);
    const end = new Date(session.end_date);
    return now >= start && now <= end;
  };

  // Verifică dacă sesiunea s-a terminat
  const isSessionPast = (session) => {
    const now = new Date();
    const end = new Date(session.end_date);
    return now > end;
  };

  if (loading) {
    return (
      <Container className="text-center mt-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Loading sessions...</p>
      </Container>
    );
  }

  return (
    <Container>
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2 className="text-primary">
          {user.role === 'profesor' ? '📅 My Sessions' : '🔍 Available Sessions'}
        </h2>
        
        {user.role === 'profesor' && (
          <Button variant="success" onClick={() => setShowModal(true)}>
            + Create New Session
          </Button>
        )}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {sessions.length === 0 ? (
        <Card className="text-center py-5 shadow">
          <Card.Body>
            <h4 className="text-muted mb-3">No sessions available</h4>
            <p className="text-muted mb-4">
              {user.role === 'profesor' 
                ? 'Create your first dissertation session to get started!' 
                : 'Check back later for available sessions from professors.'}
            </p>
            {user.role === 'profesor' && (
              <Button variant="primary" onClick={() => setShowModal(true)}>
                Create Your First Session
              </Button>
            )}
          </Card.Body>
        </Card>
      ) : (
        <Row className="g-4">
          {sessions.map(session => (
            <Col md={6} lg={4} key={session.id}>
              <Card className="h-100 shadow-sm">
                <Card.Header className={`${
                  isSessionActive(session) ? 'bg-warning text-dark' : 
                  isSessionPast(session) ? 'bg-secondary text-white' : 'bg-primary text-white'
                }`}>
                  <div className="d-flex justify-content-between align-items-center">
                    <strong>Session #{session.id}</strong>
                    <Badge bg={isSessionActive(session) ? "warning" : "light"} text="dark">
                      {isSessionActive(session) ? '🔴 Active' : 
                       isSessionPast(session) ? '⏰ Ended' : '🟢 Upcoming'}
                    </Badge>
                  </div>
                </Card.Header>
                <Card.Body>
                  <Card.Title className="mb-3">{session.professor_name}</Card.Title>
                  <Card.Text>
                    <div className="mb-2">
                      <strong>📅 Starts:</strong><br/>
                      <small className="text-muted">{formatDate(session.start_date)}</small>
                    </div>
                    <div className="mb-2">
                      <strong>📅 Ends:</strong><br/>
                      <small className="text-muted">{formatDate(session.end_date)}</small>
                    </div>
                    <div className="mb-3">
                      <strong>👥 Max students:</strong> {session.max_students}
                    </div>
                  </Card.Text>
                </Card.Body>
                <Card.Footer className="bg-light">
                  {user.role === 'student' && !isSessionPast(session) && (
                    <Button 
                      variant="primary" 
                      className="w-100"
                      onClick={() => handleApply(session.id)}
                    >
                      Apply Now
                    </Button>
                  )}
                  {user.role === 'profesor' && (
                    <div className="text-center">
                      <small className="text-muted">Created by you</small>
                    </div>
                  )}
                </Card.Footer>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Modal pentru creare sesiune nouă (doar pentru profesori) */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered>
        <Modal.Header closeButton className="bg-primary text-white">
          <Modal.Title>Create New Session</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleCreateSession}>
          <Modal.Body>
            <Form.Group className="mb-3">
              <Form.Label>
                <strong>📅 Start Date & Time</strong>
              </Form.Label>
              <Form.Control
                type="datetime-local"
                value={newSession.start_date}
                onChange={e => setNewSession({
                  ...newSession, 
                  start_date: e.target.value
                })}
                required
              />
              <Form.Text className="text-muted">
                When students can start applying
              </Form.Text>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>
                <strong>📅 End Date & Time</strong>
              </Form.Label>
              <Form.Control
                type="datetime-local"
                value={newSession.end_date}
                onChange={e => setNewSession({
                  ...newSession, 
                  end_date: e.target.value
                })}
                required
              />
              <Form.Text className="text-muted">
                When applications close
              </Form.Text>
            </Form.Group>
            
            <Form.Group className="mb-3">
              <Form.Label>
                <strong>👥 Maximum Students</strong>
              </Form.Label>
              <Form.Control
                type="number"
                min="1"
                max="20"
                value={newSession.max_students}
                onChange={e => setNewSession({
                  ...newSession, 
                  max_students: parseInt(e.target.value) || 1
                })}
              />
              <Form.Text className="text-muted">
                Maximum number of students you can accept for this session
              </Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button variant="success" type="submit">
              Create Session
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </Container>
  );
}

export default Sessions;