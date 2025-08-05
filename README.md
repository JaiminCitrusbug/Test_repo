# Medical SOAP Notes Application

A modern, responsive web application for medical professionals to record patient consultations, generate SOAP notes, and manage patient sessions.

## Features

### 🎤 Audio Recording & Transcription
- Real-time audio recording during patient consultations
- Automatic transcription using AI (Deepgram integration ready)
- Editable transcript viewer with scrollable interface

### 📝 SOAP Note Generation
- AI-powered SOAP note generation with four sections:
  - **Subjective**: Patient-reported symptoms and history
  - **Objective**: Clinical observations and vital signs
  - **Assessment**: Medical diagnosis and differentials
  - **Plan**: Treatment plan and follow-up recommendations
- Editable SOAP notes with tabbed interface
- Real-time editing and saving

### 📧 Email Functionality
- Send complete SOAP notes to doctors
- Send patient summaries to patients
- Email confirmation and status tracking
- Configurable email templates

### 👥 Patient Session Management
- Create and manage patient sessions
- Search and filter sessions by patient name or date
- Session status tracking (recording, completed, transcribed)
- Session history and analytics

### 🔐 Authentication & Security
- Secure doctor login system
- Protected routes and session management
- Demo mode for testing (accepts any credentials)

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **UI Framework**: Tailwind CSS + shadcn/ui
- **State Management**: React Context + Zustand
- **Routing**: React Router DOM
- **Build Tool**: Vite
- **Icons**: Lucide React
- **Forms**: React Hook Form + Zod validation

## Getting Started

### Prerequisites
- Node.js 18+ 
- npm or yarn

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd medical-soap-poc/frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser and navigate to `http://localhost:3000`

### Demo Login
For testing purposes, the application accepts any email and password combination.

## Project Structure

```
src/
├── components/
│   ├── ui/           # Reusable UI components (shadcn/ui)
│   └── ProtectedRoute.tsx
├── contexts/
│   └── AuthContext.tsx
├── hooks/
│   ├── useAuth.ts
│   └── use-toast.ts
├── lib/
│   ├── api.ts
│   └── utils.ts
├── pages/
│   ├── DashboardPage.tsx
│   ├── LoginPage.tsx
│   ├── SessionPage.tsx
│   ├── SessionsListPage.tsx
│   └── NotFound.tsx
└── App.tsx
```

## Key Components

### DashboardPage
- Main dashboard with patient session creation
- Real-time recording controls
- Session list with status indicators
- Quick access to recent sessions

### SessionPage
- Audio recording interface with timer
- Transcript viewer and editor
- SOAP note generation and editing
- Email sending functionality

### SessionsListPage
- Grid view of all patient sessions
- Search and filter functionality
- Session status management
- Navigation to individual sessions

## API Integration

The application is designed to integrate with:
- **FastAPI Backend**: For session management and data persistence
- **PostgreSQL Database**: For patient and session data
- **Deepgram API**: For audio transcription
- **ChatGPT API**: For SOAP note generation
- **Email Service**: For sending SOAP notes

## Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

### Environment Variables

Create a `.env` file in the root directory:

```env
VITE_API_URL=http://localhost:8000
VITE_DEEPGRAM_API_KEY=your_deepgram_key
VITE_OPENAI_API_KEY=your_openai_key
```

## Roadmap

- [x] Basic authentication system
- [x] Audio recording interface
- [x] SOAP note generation
- [x] Email functionality
- [x] Session management
- [ ] Backend API integration
- [ ] Real-time transcription
- [ ] Advanced SOAP note templates
- [ ] Patient portal
- [ ] Analytics dashboard
- [ ] Mobile app

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

This project is licensed under the MIT License.

## Support

For support or questions, please open an issue in the repository. 