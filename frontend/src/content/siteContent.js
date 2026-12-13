/**
 * VAMA Community Tracker - Centralized Text Content
 *
 * This file contains all text content used throughout the application,
 * organized by page/section for easy editing and maintenance.
 */

export const siteContent = {
  // ============================================================================
  // LOGIN PAGE
  // ============================================================================
  login: {
    // Main heading and description
    heading: "Character Submissions",
    description: "Login with your Patreon account to browse VAMA's posts",

    // Guest access (shared password, images blurred)
    guest: {
      toggle: "Have a guest password?",
      description:
        "Browse posts and tags without a Patreon account. All images are blurred.",
      placeholder: "Guest password",
      button: "Continue as guest",
      wrong: "Wrong password.",
      tooMany: "Too many wrong passwords. Try again in a few minutes.",
      off: "Guest access isn't available right now.",
      failed: "Could not sign in. Please try again.",
      banner:
        "You're browsing as a guest: images are blurred and editing is off.",
      bannerLink: "Log in with Patreon",
    },

    // Subscription error section (shown when user doesn't have required tier)
    subscriptionError: {
      title: "Subscription Required",
      ctaButton: "Subscribe on Patreon →",
      patreonUrl: "https://www.patreon.com/vama_art",
    },

    // Available subscription tiers
    tiers: [
      { name: "NSFW Art! Tier 1", price: "$5/month" },
      { name: "NSFW Art! Tier 2", price: "$15/month" },
      { name: "NSFW Art! Tier 3", price: "$30/month" },
      { name: "NSFW Art! Support", price: "$60/month" },
    ],

    // Privacy & Data Collection Information
    privacyInfo: {
      // Collapsible section heading
      toggleHeading: "What information is collected?",

      // OAuth Scopes section
      oauthScopes: {
        heading: "OAuth Scopes Requested",
        scopes: [
          {
            name: "identity",
            description: "Access your Patreon username",
          },
          {
            name: "identity.memberships",
            description: "Verify your subscription tier and patron status",
          },
        ],
      },

      // Data Storage section
      dataStorage: {
        heading: "Data Stored in Our Database",
        items: [
          "Patreon user ID (unique identifier)",
          "Patreon username (for display purposes)",
          "Subscription tier ID (to determine access level)",
          "Campaign ID (to verify VAMA subscription)",
          "Patron status (active, former, etc.)",
        ],
        note: "Note: We do NOT store your email address or any payment information.",
      },

      // Why Information Is Needed section
      whyNeeded: {
        heading: "Why This Information Is Needed",
        description:
          "This platform is exclusive to VAMA's Patreon subscribers. We need to verify your active subscription to grant access to:",
        features: [
          "Browse character posts and artwork",
          "Fix tags, characters and series, and mark posts as reviewed",
          "Participate in community features",
        ],
      },

      // Privacy & Security section
      privacySecurity: {
        heading: "Privacy & Security",
        points: [
          {
            label: "No payment information",
            description: "is collected or stored",
          },
          {
            label: "No personal data",
            description: "beyond subscription status",
          },
          {
            label: "access control",
            description: "and platform features",
            prefix: "Your data is only used for",
          },
          {
            description:
              "Your subscription is checked with Patreon on each login",
          },
          {
            description: "You can revoke access anytime through your",
            link: {
              text: "Patreon settings",
              url: "https://www.patreon.com/settings/apps",
            },
          },
        ],
      },

      // Footer disclaimer
      disclaimer:
        "By logging in, you agree to share the above information with this platform for the purpose of subscription verification and access control.",
    },

    // Mock authentication (development mode)
    mockAuth: {
      banner: {
        title: "[DEVELOPMENT MODE]",
        description:
          "Mock authentication is enabled. Select a user type to login.",
      },
      selectLabel: "Select User Type",
      detailsHeading: "Selected User Details:",
      footer: "To use real Patreon OAuth, set VITE_USE_MOCK_AUTH=false in .env",
    },
  },

  // ============================================================================
  // ABOUT PAGE
  // ============================================================================
  about: {
    // Page heading
    heading: "About VAMA Community Tracker",

    // Welcome section
    welcome: {
      heading: "Welcome!",
      paragraphs: [
        "Welcome to the VAMA Posts Search Tool, an unofficial tool for searching and browsing VAMA's old posts. This site is an unofficial personal project and is not affiliated with or endorsed by VAMA. All character artwork and content belongs to VAMA.",
      ],
    },

    // How It Works section
    howItWorks: {
      heading: "How It Works",
      sections: [
        {
          title: "Searching",
          description:
            "Use the Search page to find posts by title, character, series or tag. Click a name or tag on a card to search for it, and use Filters to leave things out or narrow by date and review status. The Browse tab lists every character, series, tag, month and day.",
        },
        {
          title: "Tags",
          description:
            "Every post has tags from an automatic tagger that looks at all of its images (the same kind of tags as booru sites). Tags with a solid fill were confirmed by a person; dashed ones are the tagger's guesses. Cards show the most distinctive tags first; a post's page lists them all.",
        },
        {
          title: "Fixing a post",
          description:
            'Click a post\'s image to open its page: all its images, and its characters, series and tags. Changes apply right away; click a tag to take it off or put it back. You can fix just one thing, or press "Looks right" to say you checked the whole post (it keeps the suggestions that are still ticked). Reviewed posts only show the tags a person confirmed.',
        },
        {
          title: "Review",
          description:
            'The Review page takes you to a post nobody has checked yet. Take off what the tagger got wrong, add what is missing, press "Looks right", and it moves on to the next one.',
        },
      ],
    },

    // Roadmap section
    roadmap: {
      heading: "Coming Soon",
      items: [
        "Dark mode",
        "Tags grouped by kind (hair, clothing, pose, …) on the post page and in Browse",
      ],
    },

    // Contact section
    contact: {
      heading: "Questions or Feedback?",
      text: "If you have any questions, suggestions, or run into any issues, feel free to contact colblitz on Discord.",
    },

    // Review progress section
    progress: {
      heading: "Review Progress",
      text: "A post counts as reviewed when a person has checked its tags, characters and series. Reviewed posts show only confirmed tags, so they are the most reliable to search.",
      button: "Review some posts",
    },
  },

  // ============================================================================
  // FOOTER DONATION LINKS
  // ============================================================================
  donate: {
    tagline: "Like this tool? Help cover server costs!",
    kofi: {
      label: "♥ Donate via Ko-fi",
      url: "https://ko-fi.com/colblitz",
    },
    paypal: {
      label: "PayPal.me",
      url: "https://paypal.me/colblitz",
    },
  },

  // ============================================================================
  // COMMUNITY REQUESTS PAGE
  // ============================================================================
  communityRequests: {
    // Page heading
    heading: "Community Requests",

    // Important Notice disclaimer banner
    disclaimer: {
      heading: "Important Notice",
      text: "This is an unofficial personal tracking tool for your character requests. It helps you keep track of what you've requested and see approximately how many other tracked requests are ahead of yours in the queue. Not all community members use this tracker, so the queue position is only an estimate based on known requests. This tool is not affiliated with or endorsed by VAMA.",
    },

    // Success messages
    successMessages: {
      requestSubmitted: "Request submitted successfully!",
      requestMarkedDone: "Request marked as done and removed from queue!",
    },

    // New Request Form
    newRequestForm: {
      heading: "Record a Request",
      fields: {
        characters: {
          label: "Characters (comma-separated)",
          placeholder: "e.g., Kafka, Himeko",
        },
        series: {
          label: "Series (comma-separated)",
          placeholder: "e.g., Honkai: Star Rail",
        },
        requestedDate: {
          label: "Requested Date",
          helpText: "When did you submit this request to VAMA?",
        },
        description: {
          label: "Description (optional)",
          placeholder: "Any additional details...",
        },
        isPrivate: {
          label: "Private Request",
          helpText:
            'Private requests will appear in the public queue, but the character and series details will be hidden from other users (shown as "[Private Request]"). Only you and admins can see the full details.',
        },
      },
      submitButton: "Record Request",
    },

    // My Requests section
    myRequests: {
      heading: "My Requests",
      statusLabels: {
        pending: "pending",
        fulfilled: "fulfilled",
      },
      queuePosition: "in queue",
      requestedOn: "Requested on:",
      notSpecified: "Not specified",
      viewFulfilledPost: "View fulfilled post →",
      markAsDoneButton: "Mark as Done",
      confirmationPrompt:
        "Mark this request as fulfilled? It will be removed from the queue.",
      confirmButton: "Yes, Mark as Done",
      cancelButton: "Cancel",
    },

    // Known Queue section
    knownQueue: {
      heading: "Known Queue",
      loading: "Loading...",
      requestedOn: "Requested on:",
      notSpecified: "Not specified",
    },

    // Empty state (when no requests exist)
    emptyState: {
      heading: "No Pending Requests",
      description:
        "The community queue is currently empty! Browse existing posts or search for characters to see what's already available.",
      browseButton: "Browse Posts",
      searchButton: "Search Posts",
    },
  },
};

export default siteContent;
