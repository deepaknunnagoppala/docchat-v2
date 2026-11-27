# DocChat AI v2 - Frontend

React + TypeScript frontend for DocChat AI v2 with modern UX, streaming chat, and PDF viewer.

## Quick Start

### Prerequisites
- Node.js 20+
- pnpm (or npm/yarn)

### Installation

```bash
# Install dependencies
pnpm install

# Copy environment file
cp .env.example .env
# Edit .env with your configuration

# Start development server
pnpm dev
```

### Environment Variables

```bash
VITE_API_URL=http://localhost:8000/api/v1
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ui/           # Reusable UI components (Button, Input, Card, Modal, etc.)
│   │   ├── layout/       # Layout components (Sidebar, Header, Layout)
│   │   ├── document/     # Document components (DocumentCard, DocumentList, DocumentUpload)
│   │   ├── chat/         # Chat components (ChatArea, ChatMessage, ChatInput)
│   │   └── pdf/          # PDF viewer component
│   ├── pages/            # Page components (Dashboard, Documents, Chat, Settings, Auth)
│   ├── stores/           # Zustand stores (authStore, uiStore)
│   ├── utils/            # Utilities (api, helpers)
│   ├── App.tsx           # Main app with routing
│   ├── main.tsx          # Entry point
│   └── index.css         # Global styles (Tailwind)
├── public/               # Static assets
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
├── Dockerfile
├── nginx.conf
└── README.md
```

## Key Features

### Authentication
- JWT-based auth with httpOnly cookies
- Automatic token refresh
- Protected routes with redirect

### Document Management
- Drag-and-drop PDF upload with progress
- Document grid/list view with pagination
- Status badges (pending, indexing, ready, error)
- Re-index and download actions

### Chat Interface
- Streaming responses via Server-Sent Events (SSE)
- Markdown rendering with syntax highlighting
- Inline citations with expandable source view
- Multi-document conversation support
- File attachment preview

### PDF Viewer
- Page navigation, zoom, rotation
- Text search with match navigation
- Responsive canvas rendering

### Settings
- Profile management
- Theme switching (light/dark/system)
- API key management (create, list, delete)
- Security settings placeholder

## Tech Stack

| Category | Technology |
|----------|------------|
| Framework | React 18 + TypeScript |
| Build | Vite 5 |
| Styling | Tailwind CSS |
| State | TanStack Query + Zustand |
| Routing | React Router 6 |
| Forms | React Hook Form + Zod |
| PDF | pdfjs-dist |
| Markdown | react-markdown + remark-gfm |
| Icons | lucide-react |
| i18n | i18next |
| Theming | next-themes |

## Development

### Commands
```bash
pnpm dev          # Start dev server
pnpm build        # Production build
pnpm preview      # Preview production build
pnpm lint         # Run ESLint
pnpm format       # Format with Prettier
pnpm typecheck    # TypeScript check
```

### Code Style
- ESLint + Prettier configured
- TypeScript strict mode
- Path aliases: `@/*` → `src/*`

## Deployment

### Docker
```bash
# Build
docker build -t docchat-frontend .

# Run
docker run -p 80:80 docchat-frontend
```

### Production Build
```bash
pnpm build
# Output in dist/
```

The nginx config proxies `/api/*` to the backend service.

## Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_URL` | Backend API base URL | `/api/v1` |

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+