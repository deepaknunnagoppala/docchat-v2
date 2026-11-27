import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

i18n
  .use(initReactI18next)
  .init({
    lng: 'en',
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    resources: {
      en: {
        translation: {
          // Common
          appName: 'DocChat AI',
          loading: 'Loading...',
          error: 'Error',
          retry: 'Retry',
          cancel: 'Cancel',
          confirm: 'Confirm',
          delete: 'Delete',
          edit: 'Edit',
          save: 'Save',
          close: 'Close',
          search: 'Search',
          filter: 'Filter',
          sort: 'Sort',
          settings: 'Settings',
          profile: 'Profile',
          logout: 'Logout',
          login: 'Login',
          register: 'Register',

          // Navigation
          dashboard: 'Dashboard',
          documents: 'Documents',
          chats: 'Chats',
          newChat: 'New Chat',

          // Auth
          email: 'Email',
          password: 'Password',
          confirmPassword: 'Confirm Password',
          fullName: 'Full Name',
          forgotPassword: 'Forgot password?',
          noAccount: "Don't have an account?",
          hasAccount: 'Already have an account?',
          signUp: 'Sign Up',
          signIn: 'Sign In',
          loggingIn: 'Logging in...',
          registering: 'Registering...',
          invalidCredentials: 'Invalid email or password',
          emailInUse: 'Email already in use',
          passwordsMismatch: 'Passwords do not match',
          passwordTooShort: 'Password must be at least 8 characters',

          // Documents
          uploadDocument: 'Upload Document',
          dragDrop: 'Drag & drop a PDF file here, or click to browse',
          uploading: 'Uploading...',
          processing: 'Processing...',
          ready: 'Ready',
          errorStatus: 'Error',
          noDocuments: 'No documents yet',
          uploadFirst: 'Upload your first PDF to get started',
          documentTitle: 'Title',
          documentPages: 'Pages',
          documentSize: 'Size',
          documentStatus: 'Status',
          deleteDocument: 'Delete document',
          reindexDocument: 'Re-index document',
          downloadDocument: 'Download',
          confirmDeleteDoc: 'Are you sure you want to delete this document? This cannot be undone.',

          // Chat
          askQuestion: 'Ask a question...',
          send: 'Send',
          thinking: 'Thinking...',
          streaming: 'Streaming...',
          newConversation: 'New Conversation',
          conversationTitle: 'Conversation Title',
          selectDocuments: 'Select Documents',
          allDocuments: 'All Documents',
          noConversations: 'No conversations yet',
          startChatting: 'Start a new chat to begin',
          clearChat: 'Clear Chat',
          exportChat: 'Export Chat',
          citationPrefix: 'Source',

          // Settings
          appearance: 'Appearance',
          theme: 'Theme',
          light: 'Light',
          dark: 'Dark',
          system: 'System',
          language: 'Language',
          apiKeys: 'API Keys',
          createApiKey: 'Create API Key',
          apiKeyName: 'Key Name',
          apiKeyExpires: 'Expires In (days)',
          apiKeyCreated: 'API Key Created',
          copyKey: 'Copy Key',
          keyCopied: 'Key copied to clipboard!',
          deleteApiKey: 'Delete API Key',
          confirmDeleteKey: 'Are you sure you want to delete this API key?',
          modelSettings: 'Model Settings',
          provider: 'Provider',
          model: 'Model',
          temperature: 'Temperature',
          maxTokens: 'Max Tokens',

          // Errors
          networkError: 'Network error. Please check your connection.',
          unauthorized: 'Session expired. Please log in again.',
          forbidden: 'You do not have permission to perform this action.',
          notFound: 'Resource not found.',
          serverError: 'Server error. Please try again later.',
          unknownError: 'An unknown error occurred.',

          // Toasts
          uploadSuccess: 'Document uploaded successfully',
          uploadFailed: 'Failed to upload document',
          deleteSuccess: 'Deleted successfully',
          deleteFailed: 'Failed to delete',
          reindexStarted: 'Re-indexing started',
          reindexFailed: 'Re-indexing failed',
          settingsSaved: 'Settings saved',
          apiKeyCreatedToast: 'API key created! Save it now - you won\'t see it again.',
        },
      },
    },
  })

export default i18n