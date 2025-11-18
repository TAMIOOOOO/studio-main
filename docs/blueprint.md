# **App Name**: GeoTrack Pro

## Core Features:

- User Authentication: Secure user login and registration system with email/password.
- Location Tracking: Continuously track user location in the background with appropriate permissions handling. Utilizes device GPS for accurate positioning.
- Real-time Location Updates (User): Users' location data sent to the Firestore database for admin monitoring.
- Admin Dashboard: Web interface for admins to view user locations, last active time, and update frequencies. Display all users in a sortable table. Visualize user locations on a map.
- Geofence Management: Admins can define and modify geofences (both radial and polygon) via the admin dashboard. Includes saving and retrieving geofence configurations to Firestore.
- Geofence Monitoring: Background service to monitor user locations against defined geofences. Generate entry and exit alerts to be displayed for admins.
- Activity Tool: Generative AI tool in the backend that analyzes user activity data (location history, time spent in geofenced areas) to provide activity summaries and trends, enhancing administrative insights. Includes LLM to help choose what user behavior data should or should not be part of a monthly summary

## Style Guidelines:

- Primary color: Deep blue (#3F51B5) to establish trust and security.
- Background color: Light gray (#F5F5F5) for a clean, professional interface.
- Accent color: Vibrant orange (#FF9800) for alerts and call-to-action buttons.
- Body and headline font: 'Inter', a sans-serif font, will be used for both headlines and body text.
- Use a consistent set of map-themed icons from a library like FontAwesome for locations and geofences.
- Implement a responsive layout using Flexbox or Grid to adapt to different screen sizes, making it installable as a web app.
- Subtle animations (e.g., fade-ins, transitions) to enhance user experience, particularly when displaying real-time location updates.