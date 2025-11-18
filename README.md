# Firebase Studio

This is a NextJS starter in Firebase Studio.

To get started, take a look at src/app/page.tsx.

## Running Locally

To run this project on your local machine, you'll need to run two separate processes in two different terminals.

### 1. Install Dependencies

First, make sure you have all the project dependencies installed:

```bash
npm install
```

### 2. Set Up Environment Variables

Create a file named `.env.local` in the root of your project. You will need to populate it with your Firebase project's web app configuration and your Google Maps API key.

```
NEXT_PUBLIC_GOOGLE_MAPS_API_KEY=YOUR_GOOGLE_MAPS_API_KEY
NEXT_PUBLIC_FIREBASE_API_KEY=YOUR_FIREBASE_API_KEY
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=YOUR_FIREBASE_AUTH_DOMAIN
NEXT_PUBLIC_FIREBASE_PROJECT_ID=YOUR_FIREBASE_PROJECT_ID
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=YOUR_FIREBASE_STORAGE_BUCKET
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=YOUR_FIREBASE_MESSAGING_SENDER_ID
NEXT_PUBLIC_FIREBASE_APP_ID=YOUR_FIREBASE_APP_ID
```

### 3. Run the Web App

In your first terminal, run the following command to start the Next.js development server. Your application will be available at `http://localhost:9002`.

```bash
npm run dev
```

### 4. Run the AI Services

In a second terminal, run the following command to start the Genkit server, which powers the app's generative AI features.

```bash
npm run genkit:dev
```

With both servers running, the application will be fully functional for local development.

## Vercel Deployment

To deploy this application to Vercel, follow these steps:

1.  **Push to a Git Repository**: Push your code to a GitHub, GitLab, or Bitbucket repository.
2.  **Import Project on Vercel**: Import the repository into Vercel. Vercel will automatically detect that it is a Next.js application.
3.  **Configure Environment Variables**: In your Vercel project settings, navigate to the "Environment Variables" section. Add all the variables from your `.env.local` file. This is a crucial step for your application to connect to Firebase, Google Maps, and Genkit services.
4.  **Deploy**: Trigger a deployment. Vercel will use the `build` command from `package.json` and deploy your application.
