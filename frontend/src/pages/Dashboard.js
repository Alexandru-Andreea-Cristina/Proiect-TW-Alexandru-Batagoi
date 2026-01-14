import React from 'react';
import { Link } from 'react-router-dom';
import { Card, Container, Row, Col, Button } from 'react-bootstrap';

function Dashboard({ user }) {
  return (
    <Container>
      <div className="text-center mb-5">
        <h1 className="display-5 text-primary">🎓 Welcome, {user.name}!</h1>
        <p className="lead">
          {user.role === 'profesor' 
            ? 'Manage your dissertation sessions and student requests' 
            : 'Browse available sessions and manage your applications'}
        </p>
      </div>

      <Row className="g-4">
        {user.role === 'profesor' ? (
          <>
            <Col md={4}>
              <Card className="h-100 shadow border-primary">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">📅</div>
                  <Card.Title>Manage Sessions</Card.Title>
                  <Card.Text>
                    Create new dissertation sessions or manage existing ones.
                    Set dates and maximum number of students.
                  </Card.Text>
                  <Link to="/sessions">
                    <Button variant="primary" className="w-100">
                      Go to Sessions
                    </Button>
                  </Link>
                </Card.Body>
              </Card>
            </Col>

            <Col md={4}>
              <Card className="h-100 shadow border-success">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">📋</div>
                  <Card.Title>Review Requests</Card.Title>
                  <Card.Text>
                    View and respond to student applications.
                    Approve or reject requests with feedback.
                  </Card.Text>
                  <Link to="/my-requests">
                    <Button variant="success" className="w-100">
                      View Requests
                    </Button>
                  </Link>
                </Card.Body>
              </Card>
            </Col>

            <Col md={4}>
              <Card className="h-100 shadow border-info">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">📊</div>
                  <Card.Title>Statistics</Card.Title>
                  <Card.Text>
                    View statistics about your sessions,
                    approved students, and activity reports.
                  </Card.Text>
                  <Button variant="info" className="w-100" disabled>
                    Coming Soon
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          </>
        ) : (
          <>
            <Col md={4}>
              <Card className="h-100 shadow border-primary">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">🔍</div>
                  <Card.Title>Browse Sessions</Card.Title>
                  <Card.Text>
                    Find available dissertation sessions from professors.
                    Apply to sessions that match your interests.
                  </Card.Text>
                  <Link to="/sessions">
                    <Button variant="primary" className="w-100">
                      Browse Sessions
                    </Button>
                  </Link>
                </Card.Body>
              </Card>
            </Col>

            <Col md={4}>
              <Card className="h-100 shadow border-warning">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">📄</div>
                  <Card.Title>My Applications</Card.Title>
                  <Card.Text>
                    Track the status of your applications.
                    Upload signed documents and view professor feedback.
                  </Card.Text>
                  <Link to="/my-requests">
                    <Button variant="warning" className="w-100">
                      My Applications
                    </Button>
                  </Link>
                </Card.Body>
              </Card>
            </Col>

            <Col md={4}>
              <Card className="h-100 shadow border-success">
                <Card.Body className="text-center">
                  <div className="display-4 mb-3">✅</div>
                  <Card.Title>Approved Thesis</Card.Title>
                  <Card.Text>
                    Once approved, you can upload your final
                    dissertation document and view all details here.
                  </Card.Text>
                  <Button variant="success" className="w-100" disabled>
                    View Thesis
                  </Button>
                </Card.Body>
              </Card>
            </Col>
          </>
        )}
      </Row>
    </Container>
  );
}

export default Dashboard;