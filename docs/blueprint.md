# **App Name**: Project Marketplace

## Core Features:

- Project Upload & Approval: Sellers upload projects with details (title, description, category, tech stack, price, documentation, source code, demo link, screenshots). Admins review and approve/reject projects before publishing.
- Browse & Purchase Projects: Buyers can browse, search, and filter projects by category, tech stack, price, and ratings. They can purchase projects and download documentation & source code after payment. AI tools recommend relevant projects based on viewing and purchase history.
- Secure Authentication: Implement secure authentication using Google Sign-in and Email/Password with role-based access control (admin, seller, buyer). Protected routes are implemented to restrict access.
- Payment Integration: Integrate Razorpay or Stripe for payment processing. The platform takes a 10% commission on each sale.  The rest goes to the seller.
- Real-time Notifications: Implement real-time notifications for new project uploads (admin), project approval (seller and all users), purchase completion (seller), and withdrawal requests (admin).
- Admin Analytics Dashboard: Provide an admin analytics dashboard with total users, total projects, pending approvals, total revenue, total commission earned, monthly sales chart, top-selling projects, and top sellers.
- AI-Powered Project Plagiarism Checker: Use AI to verify the code to prevent users from selling stolen content.

## Style Guidelines:

- Primary color: Blue (#3498DB) to evoke trust and professionalism, fitting for a SaaS marketplace.
- Background color: Light gray (#ECF0F1), providing a clean and neutral backdrop.
- Accent color: Green (#2ECC71) for highlighting important actions and approvals, adding a touch of positivity.
- Body and headline font: 'Inter', a sans-serif font providing a clean and modern feel, appropriate for both headlines and body text.
- Use professional and consistent icons from a library like FontAwesome or Material Icons, with a focus on clarity and ease of understanding.
- Clean, well-structured layout with clear sections for featured projects, testimonials, and pricing. Use whitespace effectively to improve readability and reduce clutter.
- Subtle animations for loading states, transitions, and user interactions to enhance the user experience without being distracting.