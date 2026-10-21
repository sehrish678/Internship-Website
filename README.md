# Internship Management System

A web-based Internship Management System designed to streamline internship applications, student management, attendance tracking, daily task submissions, and performance monitoring through role-based dashboards.

## Overview

The Internship Management System provides a centralized platform for managers, instructors, and students to manage internship activities efficiently. It aims to simplify the internship workflow, improve communication, and make student progress easier to track.

## User Roles

### 1. Manager
- Review instructor applications.
- Approve or reject instructor applications.
- Monitor students, instructors, and internship activities.
- View attendance records and daily work submissions.
- Track student performance through reports and graphs.
- Access monthly performance reports.

### 2. Instructor
- Access students assigned to their specific domain.
- Review student applications.
- Select or reject students.
- Block or unblock students when required.
- Monitor attendance and daily work submissions.
- Track student progress and performance.

### 3. Student
- Register and access the student dashboard.
- Check in and check out for attendance.
- Upload daily work and task submissions.
- View attendance and work submission status.
- Track personal internship progress.

## Internship Domains

The system is designed to support the following internship domains:

- Web Development
- Artificial Intelligence (AI)
- Cyber Security
- Game Development
- AI Agents

## Technology Stack

**Frontend**
- React.js
- Vite
- React Router
- React Icons
- CSS

**Backend**
- Node.js
- Express.js
- REST APIs

**Database**
- PostgreSQL

**Development Tools**
- Git
- GitHub
- Visual Studio Code
- Postman

## Project Structure

```text
Internship-Website/
├── frontend/
│   ├── src/
│   │   ├── auth/
│   │   ├── components/
│   │   ├── dashboard/
│   │   ├── data/
│   │   ├── hooks/
│   │   └── pages/
│   └── package.json
│
├── internship-Backend/
│   ├── docs/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── db/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   └── validators/
│   ├── storage/
│   └── tests/
│
└── README.md
```

*Note: The structure may evolve as development progresses. Add backend configuration and entry-point files as they are implemented.*

## Key Features

- Role-based dashboards for managers, instructors, and students.
- Instructor application and approval workflow.
- Domain-based student management.
- Student selection, rejection, blocking, and unblocking.
- Attendance check-in and check-out.
- Daily work and task submissions.
- Missing-submission tracking.
- Performance graphs and monthly reports.
- PostgreSQL database integration.

## Getting Started

### Prerequisites

Install the following tools before running the project:

- [Node.js](https://nodejs.org/)
- npm (included with Node.js)
- [PostgreSQL](https://www.postgresql.org/)
- [Git](https://git-scm.com/)

### 1. Clone the Repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd Internship-Website
```

Replace `<YOUR_GITHUB_REPOSITORY_URL>` with your actual GitHub repository URL.

### 2. Set Up the Frontend

```bash
cd frontend
npm install
npm run dev
```

Open the local URL displayed by Vite in your terminal.

### 3. Set Up the Backend

The backend setup instructions will be finalized after the backend entry point, `package.json`, environment configuration, and database connection are implemented.

### 4. Configure PostgreSQL

Create a PostgreSQL database and configure the database connection using environment variables once the backend configuration is ready.

Never commit database passwords, API keys, or other secrets to GitHub.

## Security Considerations

- Store passwords securely using an appropriate password-hashing method.
- Protect restricted routes with authentication and role-based authorization.
- Validate and sanitize incoming data.
- Validate uploaded CVs and documents.
- Keep credentials and environment variables out of version control.

## Project Status

**Development in Progress**

The project is being developed incrementally, starting with the frontend structure and backend architecture. Features will be tested and integrated as implementation progresses.

## Future Improvements

- Complete authentication and authorization.
- Connect frontend APIs with the PostgreSQL database.
- Implement attendance and submission workflows.
- Add interactive performance analytics.
- Improve error handling and automated testing.
- Deploy the application for online access.

## Contribution

Contributions, suggestions, and feedback are welcome. Changes should be tested before being merged into the main branch.

## License

A license can be added when the project's distribution and usage terms are decided.
