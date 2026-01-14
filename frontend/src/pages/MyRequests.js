import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  Container, Card, Badge, Button, Modal,
  Form, Alert, Spinner, Row, Col
} from 'react-bootstrap';

function MyRequests({ user }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showResponseModal, setShowResponseModal] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [responseData, setResponseData] = useState({
    status: 'approved',
    professor_response: ''
  });
  const [uploadingFile, setUploadingFile] = useState(null);
  const [uploadingStudentFile, setUploadingStudentFile] = useState({});

  // Încarcă cererile din backend
  const fetchRequests = async () => {
    setLoading(true);
    try {
      const response = await axios.get('/my-requests');
      setRequests(response.data);
      setError('');
    } catch (err) {
      setError('Failed to load requests. Please try again later.');
      console.error('Error fetching requests:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  // Profesorul răspunde la o cerere
  const handleResponse = (request) => {
    setSelectedRequest(request);
    setResponseData({
      status: 'approved',
      professor_response: ''
    });
    setUploadingFile(null);
    setShowResponseModal(true);
  };

  const submitResponse = async () => {
    try {
      const formData = new FormData();
      formData.append('status', responseData.status);
      formData.append('professor_response', responseData.professor_response);
      
      if (uploadingFile) {
        formData.append('file', uploadingFile);
      }

      await axios.put(`/requests/${selectedRequest.id}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      setShowResponseModal(false);
      setSelectedRequest(null);
      setUploadingFile(null);
      fetchRequests();
      alert('✅ Response submitted successfully!');
    } catch (err) {
      alert(err.response?.data?.error || '❌ Failed to submit response');
    }
  };

  // Studentul încarcă cererea semnată
  const handleStudentFileUpload = async (requestId, file) => {
    if (!file) {
      alert('Please select a file first!');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('file', file);

      await axios.put(`/requests/${requestId}`, formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });

      alert('✅ File uploaded successfully!');
      setUploadingStudentFile(prev => ({ ...prev, [requestId]: null }));
      fetchRequests();
    } catch (err) {
      alert(err.response?.data?.error || '❌ Failed to upload file');
    }
  };

  // Formatează data pentru afișare
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('ro-RO', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Badge-uri pentru status
  const getStatusBadge = (status) => {
    const variants = {
      pending: { bg: 'warning', text: '⏳ Pending', icon: '⏳' },
      approved: { bg: 'success', text: '✅ Approved', icon: '✅' },
      rejected: { bg: 'danger', text: '❌ Rejected', icon: '❌' }
    };
    
    const variant = variants[status] || variants.pending;
    return (
      <Badge bg={variant.bg} className="px-3 py-2">
        {variant.icon} {variant.text}
      </Badge>
    );
  };

  if (loading) {
    return (
      <Container className="text-center mt-5">
        <Spinner animation="border" variant="primary" />
        <p className="mt-3">Loading requests...</p>
      </Container>
    );
  }

  return (
    <Container>
      <h2 className="mb-4 text-primary">
        {user.role === 'profesor' ? '📋 Student Requests' : '📄 My Applications'}
      </h2>

      {error && <Alert variant="danger">{error}</Alert>}

      {requests.length === 0 ? (
        <Card className="text-center py-5 shadow">
          <Card.Body>
            <h4 className="text-muted mb-3">No requests found</h4>
            <p className="text-muted mb-4">
              {user.role === 'profesor' 
                ? 'Students will appear here when they apply to your sessions' 
                : 'You haven\'t applied to any sessions yet.'}
            </p>
            {user.role === 'student' && (
              <Button 
                variant="primary" 
                onClick={() => window.location.href = '/sessions'}
              >
                Browse Available Sessions
              </Button>
            )}
          </Card.Body>
        </Card>
      ) : (
        <Row className="g-4">
          {requests.map(request => (
            <Col md={6} key={request.id}>
              <Card className="shadow-sm h-100">
                <Card.Header className="bg-light">
                  <div className="d-flex justify-content-between align-items-center">
                    <h5 className="mb-0">
                      {user.role === 'profesor' 
                        ? `👨‍🎓 ${request.student_name}` 
                        : `👨‍🏫 Prof. ${request.professor_name}`}
                    </h5>
                    {getStatusBadge(request.status)}
                  </div>
                </Card.Header>
                <Card.Body>
                  <p className="mb-2">
                    <strong>📅 Applied on:</strong> {formatDate(request.created_at)}
                  </p>
                  
                  {request.professor_response && (
                    <Alert variant={
                      request.status === 'approved' ? 'success' : 
                      request.status === 'rejected' ? 'danger' : 'info'
                    } className="small mt-3">
                      <strong>💬 Professor feedback:</strong><br/>
                      {request.professor_response}
                    </Alert>
                  )}

                  {/* Secțiune pentru upload cerere semnată (student) */}
                  {user.role === 'student' && request.status === 'approved' && (
                    <div className="mt-3">
                      {!request.student_file ? (
                        <>
                          <Alert variant="warning" className="small">
                            <strong>📤 Action required:</strong> Please upload your signed dissertation application
                          </Alert>
                          <Form.Group className="mt-2">
                            <Form.Label>
                              <small>Upload signed application:</small>
                            </Form.Label>
                            <div className="d-flex">
                              <Form.Control
                                type="file"
                                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                                onChange={e => setUploadingStudentFile({
                                  ...uploadingStudentFile,
                                  [request.id]: e.target.files[0]
                                })}
                                className="me-2"
                              />
                              <Button 
                                variant="success" 
                                size="sm"
                                onClick={() => handleStudentFileUpload(
                                  request.id, 
                                  uploadingStudentFile[request.id]
                                )}
                                disabled={!uploadingStudentFile[request.id]}
                              >
                                Upload
                              </Button>
                            </div>
                            <Form.Text className="text-muted">
                              Max 5MB. Supported: PDF, Word, JPG, PNG
                            </Form.Text>
                          </Form.Group>
                        </>
                      ) : (
                        <Alert variant="success" className="small">
                          <strong>📎 Your file:</strong>{' '}
                          <a 
                            href={`http://localhost:5000/uploads/${request.student_file}`} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="text-decoration-none"
                          >
                            <Badge bg="info" className="ms-2">Download</Badge>
                          </a>
                          <br/>
                          <small className="text-muted">Uploaded successfully!</small>
                        </Alert>
                      )}
                    </div>
                  )}

                  {/* Fișier profesor (dacă există) */}
                  {request.professor_file && (
                    <div className="mt-2">
                      <strong>📎 Professor's file:</strong>{' '}
                      <a 
                        href={`http://localhost:5000/uploads/${request.professor_file}`} 
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="text-decoration-none"
                      >
                        <Badge bg="secondary" className="ms-2">Download</Badge>
                      </a>
                    </div>
                  )}

                  {/* Mesaj pentru student după respingere */}
                  {user.role === 'student' && request.status === 'rejected' && (
                    <Alert variant="danger" className="small mt-3">
                      <strong>⚠️ Application rejected</strong><br/>
                      You can apply to other sessions.
                      <div className="mt-2">
                        <Button 
                          variant="outline-danger" 
                          size="sm"
                          onClick={() => window.location.href = '/sessions'}
                        >
                          Browse Other Sessions
                        </Button>
                      </div>
                    </Alert>
                  )}
                </Card.Body>
                <Card.Footer>
                  {user.role === 'profesor' && request.status === 'pending' && (
                    <Button 
                      variant="primary" 
                      className="w-100"
                      onClick={() => handleResponse(request)}
                    >
                      Respond to Request
                    </Button>
                  )}
                  
                  {user.role === 'student' && request.status === 'pending' && (
                    <div className="text-center">
                      <Badge bg="info" className="px-3 py-2">
                        ⏳ Waiting for professor's response
                      </Badge>
                    </div>
                  )}

                  {user.role === 'student' && request.status === 'approved' && request.student_file && (
                    <div className="text-center">
                      <Badge bg="success" className="px-3 py-2">
                        ✅ Completed! File uploaded and approved
                      </Badge>
                    </div>
                  )}
                </Card.Footer>
              </Card>
            </Col>
          ))}
        </Row>
      )}

      {/* Modal pentru răspuns profesor */}
      <Modal show={showResponseModal} onHide={() => setShowResponseModal(false)} centered>
        <Modal.Header closeButton className="bg-primary text-white">
          <Modal.Title>Respond to Student Request</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedRequest && (
            <p className="mb-3">
              <strong>Student:</strong> {selectedRequest.student_name}
            </p>
          )}
          
          <Form.Group className="mb-3">
            <Form.Label><strong>Decision</strong></Form.Label>
            <Form.Select
              value={responseData.status}
              onChange={e => setResponseData({
                ...responseData,
                status: e.target.value
              })}
              className="mb-3"
            >
              <option value="approved">✅ Approve Application</option>
              <option value="rejected">❌ Reject Application</option>
            </Form.Select>
          </Form.Group>

          <Form.Group className="mb-3">
            <Form.Label>
              <strong>
                {responseData.status === 'approved' ? '💬 Feedback (optional)' : '💬 Reason for rejection'}
              </strong>
            </Form.Label>
            <Form.Control
              as="textarea"
              rows={4}
              placeholder={
                responseData.status === 'approved' 
                  ? 'Add any feedback or instructions for the student...' 
                  : 'Please provide a reason for rejecting this application...'
              }
              value={responseData.professor_response}
              onChange={e => setResponseData({
                ...responseData,
                professor_response: e.target.value
              })}
            />
          </Form.Group>

          {/* Upload file pentru profesor */}
          {responseData.status === 'approved' && (
            <Form.Group className="mb-3">
              <Form.Label>
                <strong>📎 Upload response file (optional)</strong>
              </Form.Label>
              <Form.Control
                type="file"
                accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
                onChange={e => setUploadingFile(e.target.files[0])}
              />
              <Form.Text className="text-muted">
                You can upload guidelines, template, or other documents for the student
              </Form.Text>
              {uploadingFile && (
                <Alert variant="info" className="small mt-2">
                  Selected: {uploadingFile.name} ({(uploadingFile.size / 1024).toFixed(1)} KB)
                </Alert>
              )}
            </Form.Group>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowResponseModal(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submitResponse}>
            Submit Response
          </Button>
        </Modal.Footer>
      </Modal>
    </Container>
  );
}

export default MyRequests;