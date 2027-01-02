// This file is auto-generated, do not edit directly.
// Run `yarn w intl gen:messages` to update.

declare const messages: {
  "Announcements": {
    "dismiss": "Got it",
    "v3-released": {
      "title": "Storyteller v3 is here!",
      "p1": "Thank you so much for your patience, for all your bug reports, and for going on this journey of the v3 beta with us!",
      "lastBeta": "This release, <code>{version}</code>, is the last beta. To keep getting updates, please change the image tag in your compose file to one of these:",
      "latest": "<code>latest</code> for (relatively) stable updates twice a month.",
      "nightly": "<code>nightly</code> to stay up to date with all the latest goodies coming out of Storyteller! (But it might break a little bit sometimes.)",
      "gpu": "Using a GPU? The tags have changed a little bit. Use <code>latest-cuda-12</code>, <code>latest-cuda-13</code> or <code>latest-vulkan</code>, or the same with nightly, like <code>nightly-cuda-12</code>.",
      "readPost": "Read our announcement post!"
    },
    "whisper-aligner-removed": {
      "title": "The Whisper aligner has been removed",
      "p1": "We have removed the old Whisper aligner. Please use, and enjoy, the new CTC aligner instead.",
      "p2": "If you relied on any of the third-party cloud transcription services, we are already working on a cloud option for the CTC aligner, and it will be here very soon."
    },
    "usernames-renamed": {
      "title": "Some usernames were renamed",
      "p1": "Usernames now have to be unique, and can't match another user's email address. The users below had a username that clashed, so we gave them a new one ending in \"-renamed-\". They can still sign in with their email address, and will be asked to pick a new username. Apologies for the inconvenience!",
      "user": "User",
      "oldUsername": "Old username",
      "newUsername": "New username",
      "manageUsers": "Manage users"
    },
    "username-renamed": {
      "title": "Your username was changed",
      "p1": "Your username was the same as one used by an earlier account, so we had to rename it. Apologies for the inconvenience!",
      "renamedTo": "Your username <code>{oldUsername}</code> is now <code>{newUsername}</code>. You can keep signing in with your email address.",
      "changeUsername": "Change username"
    },
    "secret-key-changed": {
      "title": "Your secret key has changed",
      "p1": "Storyteller can't read these passwords and tokens without the old key, so please enter them again:",
      "authProviders": "{provider} client secret",
      "ctcServerApiKey": "Alignment server API key",
      "hardcoverApiToken": "Hardcover token",
      "smtpPassword": "SMTP password",
      "putBack": "Did you remove or change <code>STORYTELLER_SECRET_KEY</code> or <code>STORYTELLER_SECRET_KEY_FILE</code>? Put the old one back and restart Storyteller, and you won't have to enter anything. Your books and accounts are fine either way."
    }
  },
  "Layout": {
    "description": "A simple tool for syncing audiobooks and ebooks",
    "title": "Storyteller"
  },
  "LoginPage": {
    "welcomeBack": "Welcome back!",
    "title": "Login",
    "username": "Username",
    "usernameOrEmail": "Username or email",
    "password": "Password",
    "login": "Login",
    "continueWith": "Or continue with",
    "loginToYourStorytellerAccount": "Login to your Storyteller account",
    "somethingWentWrongPleaseTryAgain": "Something went wrong. Please try again.",
    "invalidUsernameOrPassword": "Invalid username or password",
    "loggingIn": "Logging in...",
    "forgotPassword": "Forgot password?",
    "passwordResetSuccess": "Your password has been reset. Log in with your new password.",
    "passwordResetInvalid": "That reset link is invalid or has expired. Request a new one."
  },
  "ForgotPasswordPage": {
    "title": "Forgot password",
    "resetYourPassword": "Reset your password",
    "enterYourUsernameOrEmail": "Enter your username or email and we will send you a reset link",
    "usernameOrEmail": "Username or email",
    "sendResetLink": "Send reset link",
    "sending": "Sending...",
    "checkYourEmail": "Check your email",
    "resetLinkSent": "If an account matches, we sent a password reset link to its email address.",
    "backToLogin": "Back to login"
  },
  "AuthDeniedPage": {
    "title": "Access denied",
    "description": "Your account is not authorized to use this server.",
    "backToLogin": "Back to login"
  },
  "ResetPasswordPage": {
    "title": "Reset password",
    "chooseANewPassword": "Choose a new password",
    "enterANewPassword": "Enter a new password for your account",
    "newPassword": "New password",
    "confirmNewPassword": "Confirm new password",
    "setNewPassword": "Set new password",
    "saving": "Saving...",
    "backToLogin": "Back to login"
  },
  "AcceptInvitePage": {
    "title": "Accept invite",
    "youAreInvited": "You're invited!",
    "setUpYourAccount": "Set up your account to get started",
    "email": "Email",
    "fullName": "Full name",
    "username": "Username",
    "password": "Password",
    "createAccount": "Create account",
    "creatingAccount": "Creating account...",
    "signUpWithPassword": "Sign up with a password",
    "continueWith": "Or continue with",
    "usernameTaken": "That username is taken"
  },
  "DevicePage": {
    "title": "Approve device sign-in",
    "approveDeviceSignIn": "Approve device sign-in",
    "enterTheCodeShownOnYourDevice": "Enter the code shown on your device to approve sign-in.",
    "code": "Code",
    "findRequest": "Find request",
    "noMatchingRequest": "No pairing request matches that code. Check the code on your device and try again.",
    "expired": "This pairing request has expired. Start again from your app.",
    "approved": "This device is approved. Return to the app to finish pairing.",
    "denied": "This pairing request was denied. Start again from your app if needed.",
    "consumed": "This pairing request has already been used.",
    "pending": "Approve this request to let the app sign in to your account.",
    "pollingInterval": "Your device checks back about every {seconds} seconds.",
    "approve": "Approve",
    "deny": "Deny"
  },
  "DeviceStartPage": {
    "title": "Pair a device",
    "pairADevice": "Pair a device",
    "scanThisQrCode": "Scan this QR code from your device.",
    "qrCodeLabel": "QR code for device pairing",
    "openQrCode": "Open QR code",
    "manualEntry": "If scanning does not work, open {url} on another device or browser and enter the code above.",
    "expiresIn": "This code expires in {minutes} minutes. Refresh this page to get a new one.",
    "backToProfile": "Back to your profile"
  },
  "InitPage": {
    "title": "Setup",
    "welcomeToStoryteller": "Welcome to Storyteller!",
    "createYourAdminAccount": "Create your admin account to get started",
    "email": "Email",
    "fullName": "Full name",
    "username": "Username",
    "password": "Password",
    "createAdminUser": "Create admin user",
    "creatingAdminUser": "Creating admin user...",
    "somethingWentWrongPleaseTryAgain": "Something went wrong. Please try again."
  },
  "HomePage": {
    "title": "Home",
    "hero": {
      "eyebrow": "Where you left off",
      "by": "by {authors}",
      "narratedBy": "narrated by {narrators}",
      "readAlong": "Read aloud",
      "read": "Read",
      "listen": "Listen",
      "viewDetails": "View details",
      "percent": "{percent, number}%",
      "timeLeft": "about {time} left"
    },
    "stats": {
      "inProgress": "In progress",
      "finishedThisYear": "Finished this year",
      "inLibrary": "In the library",
      "tags": "Tags",
      "authors": "{count, plural, one {# author} other {# authors}}"
    },
    "shelf": {
      "seeAll": "See all"
    },
    "actions": {
      "scrollLeft": "Scroll left",
      "scrollRight": "Scroll right"
    },
    "sections": {
      "empty": "No sections configured yet.",
      "customize": "Customize",
      "title": "Customize Home Page",
      "description": "Add, remove, and reorder the sections shown on your home page.",
      "createNewShelf": "Create New Shelf",
      "hidden": "Hidden sections ({count, number})",
      "show": "Show",
      "save": "Save Changes",
      "hideFromHome": "Hide from home",
      "deletePermanently": "Delete shelf permanently",
      "deletePermanentlyDescription": "This will permanently delete this shelf. All books will remain in your library.",
      "customShelf": "Custom shelf",
      "sectionMenu": "Section options",
      "hideSection": "Hide this section",
      "editShelf": "Edit shelf",
      "deleteShelf": "Delete shelf"
    },
    "getStarted": {
      "title": "Get started",
      "description": "Add books to your library and organize them into shelves.",
      "uploadBook": "Upload a book",
      "importBook": "Import a book",
      "createShelf": "Create a shelf",
      "importSettings": "Setup import rules",
      "dismiss": "Dismiss",
      "farewell": {
        "title": "Good luck!",
        "body": "You can add this section back by clicking the customize icon in the top right of this page again."
      }
    },
    "addSection": {
      "label": "Add a section or shelf"
    },
    "kinds": {
      "hero": {
        "name": "Where You Left Off",
        "description": "Highlights the book you most recently read"
      },
      "stats": {
        "name": "Stats",
        "description": "Shows a summary of your library"
      },
      "currentlyReading": {
        "name": "Currently Reading",
        "description": "Shows books with 'Reading' status"
      },
      "nextUpInSeries": {
        "name": "Next Up in Series",
        "description": "Shows next unread books in series you've started"
      },
      "recentlyAdded": {
        "name": "Recently Added",
        "description": "Shows recently added books"
      },
      "custom": {
        "name": "Custom Shelf",
        "description": "Custom shelf"
      },
      "getStarted": {
        "name": "Get Started",
        "description": "Quick actions to add books and shelves"
      },
      "addSection": {
        "name": "Add Section",
        "description": "A button to add a new section or shelf"
      }
    }
  },
  "CollectionsPage": {
    "title": "Collections"
  },
  "Opds": {
    "catalog": "Storyteller Catalog",
    "allBooks": "All Books",
    "searchResults": "Search results for {query}",
    "searchName": "Storyteller Search",
    "searchDescription": "Search your Storyteller library.",
    "sortBy": "Sort by",
    "order": "Order",
    "asc": "Ascending",
    "desc": "Descending",
    "format": "Format",
    "allFormats": "All formats",
    "formats": {
      "readaloud": "Readaloud",
      "ebook": "Ebook",
      "audiobook": "Audiobook"
    }
  },
  "NotFoundPage": {
    "title": "Page not found",
    "description": "We couldn't find the page you were looking for. It may have moved or no longer exists.",
    "goBack": "Go back",
    "home": "Home"
  },
  "ForbiddenPage": {
    "title": "Forbidden",
    "description": "Halt! You have violated the law. You are not authorized to access this page. If you believe this is an error, please contact your administrator.",
    "goBack": "Go back in shame",
    "home": "Home"
  },
  "BooksPage": {
    "title": "Books",
    "addBook": "Add Book",
    "uploadBook": "Upload Book",
    "importBook": "Import Book from server",
    "seachBooksPlaceholder": "Search...",
    "filters": {
      "filters": "Filters",
      "search": "Search",
      "media": "Media",
      "allMediaTypes": "All media types",
      "collection": "Collection",
      "allCollections": "All collections",
      "series": "Series",
      "allSeries": "All series",
      "status": "Status",
      "allStatuses": "All statuses",
      "clearAllFilters": "Clear all filters",
      "advanced": "Advanced filter",
      "closeAdvanced": "Hide advanced filter",
      "advancedSummary": "Advanced filter ({count, number})",
      "saveAsShelf": "Save as shelf"
    },
    "sortBy": {
      "createdAt": "Date added",
      "updatedAt": "Date updated",
      "title": "Title",
      "publicationDate": "Publication date",
      "releaseDate": "Release date",
      "searchHint": "Search sort options...",
      "tooltip": "Sort by",
      "reset": "Reset sorting"
    },
    "toggleSort": {
      "tooltip": "Toggle sort direction"
    },
    "displayOptions": {
      "moreFields": "More fields",
      "layout": "Layout",
      "view": "View",
      "auto": "Auto",
      "searchHint": "Search display options...",
      "hint": "Show on item",
      "tooltip": "Display options",
      "grid": "Grid",
      "list": "List",
      "cards": "Cards",
      "coversOnly": "Covers only",
      "cardSize": {
        "title": "Card size",
        "extraSmall": "Extra small",
        "small": "Small",
        "medium": "Medium",
        "large": "Large",
        "extraLarge": "Extra large"
      },
      "coverFit": {
        "title": "Cover fit"
      },
      "coverType": {
        "title": "Cover type",
        "doubleCover": "Double cover",
        "ebookCover": "Ebook cover",
        "audiobookCover": "Audiobook cover"
      },
      "cardSpacing": {
        "title": "Card spacing",
        "compact": "Compact",
        "cozy": "Cozy",
        "spacious": "Spacious"
      },
      "rows": "Rows",
      "table": "Table",
      "thumbnails": "Thumbnails",
      "appearance": "Appearance",
      "intensity": "Colors",
      "badges": "Badges",
      "card": "Card",
      "row": "Row",
      "readaloudIcon": "Readaloud icon",
      "processingIcon": "Processing icon",
      "missingFiles": "Missing files"
    },
    "count": {
      "summary": "{shown, number} of {total, number}",
      "allLoaded": "{total, number} books",
      "loaded": "{shown, number} loaded",
      "loadRemaining": "Load remaining ({count, number})",
      "loadingAll": "Loading all…",
      "alwaysLoadAll": "Always load all books",
      "alwaysLoadAllHint": "Loads every match at once. Slower on large libraries."
    }
  },
  "BookList": {
    "emptyState": "No books found",
    "emptyStateSub": "Try adjusting your search or filters",
    "columnMenu": {
      "autofit": "Fit to content",
      "resetWidth": "Reset width",
      "moveLeft": "Move left",
      "moveRight": "Move right",
      "hide": "Hide column"
    }
  },
  "LibraryPage": {
    "filter": "Filter…",
    "Identifier": {
      "plain": "Identifier",
      "by": "By Identifier",
      "none": "(no identifier)"
    },
    "emptyStateSub": "Select an item in the sidebar to see its books",
    "allItems": "All",
    "Shelves": {
      "plain": "Shelves",
      "by": "By Shelf",
      "none": "(no shelf)"
    },
    "Series": {
      "plain": "Series",
      "by": "By Series",
      "none": "(no series)"
    },
    "Authors": {
      "plain": "Authors",
      "by": "By Author",
      "none": "(no author)"
    },
    "Narrators": {
      "plain": "Narrators",
      "by": "By Narrator",
      "none": "(no narrator)"
    },
    "Translators": {
      "plain": "Translators",
      "by": "By Translator",
      "none": "(no translator)"
    },
    "Tags": {
      "plain": "Tags",
      "by": "By Tag",
      "none": "(no tags)"
    },
    "Collections": {
      "plain": "Collections",
      "by": "By Collection",
      "none": "(no collection)"
    },
    "PublicationYear": {
      "plain": "Year",
      "by": "By Year",
      "none": "(no year)"
    },
    "Rating": {
      "plain": "Rating",
      "by": "By Rating",
      "none": "(unrated)"
    },
    "Status": {
      "plain": "Status",
      "by": "By Status",
      "none": "(no status)"
    },
    "Formats": {
      "plain": "Format",
      "by": "By Format"
    },
    "BookReports": {
      "title": "Book Reports",
      "by": "By Grade",
      "none": "(no grade)",
      "emptyState": "No graded books yet, try aligning some books",
      "all": "All graded"
    },
    "search": "Search...",
    "pinAsShelf": "Pin as shelf",
    "sortByCount": "Sort by count",
    "sortByName": "Sort by name"
  },
  "FacetOverview": {
    "noResults": "No items match your search",
    "empty": "No items found"
  },
  "EntityActions": {
    "createShelf": "Create shelf",
    "mergeInto": "Merge into...",
    "createShelfWith": "Create shelf with selected",
    "deleteTitle": "Delete {count, number} {entity}?",
    "deleteDescription": "This will remove the selected items and unlink them from all books. This cannot be undone.",
    "mergeTitle": "Merge {count, number} items into \"{target}\"?",
    "mergeSuccess": "Books merged successfully",
    "mergeFailed": "Failed to merge books",
    "mergeDescription": "All books from the other selected items will be reassigned to the target. The other items will be deleted.",
    "shiftSkipHint": "hold shift to skip this next time",
    "editTag": "Edit Tag",
    "editTagDescription": "Update the tag name, icon, and color.",
    "tagName": "Tag name",
    "iconAndColor": "Icon & Color",
    "createCollection": "Create collection",
    "createTag": "Create tag",
    "createSeries": "Create series",
    "editCreator": "Edit Creator",
    "editCreatorDescription": "Update the creator name and sort name.",
    "creatorName": "Creator name",
    "sortAs": "Sort as (file as)",
    "sortAsPlaceholder": "e.g. Martin, G. R. R.",
    "nameRequired": "Name is required",
    "editStatus": "Edit Status Label",
    "editStatusDescription": "Change the display name for this status. The internal identifier stays the same.",
    "statusLabel": "Display label",
    "statusKind": "Internal name",
    "createStatus": "Create status",
    "createStatusDescription": "Add a new status that can be assigned to books.",
    "statusName": "Status name",
    "statusNameHint": "This is the permanent internal identifier. It cannot be changed later.",
    "deleteStatusConfirm": "Books with this status will become unset.",
    "coreStatus": "Core",
    "entityTypes": {
      "tag": "{count, plural, one {tag} other {tags}}",
      "creator": "{count, plural, one {creator} other {creators}}",
      "series": "{count, plural, one {series} other {series}}",
      "collection": "{count, plural, one {collection} other {collections}}",
      "status": "{count, plural, one {status} other {statuses}}",
      "shelf": "{count, plural, one {shelf} other {shelves}}",
      "identifier": "{count, plural, one {identifier} other {identifiers}}"
    },
    "editIdentifier": "Edit Identifier",
    "editIdentifierDescription": "Update the identifier name and link template.",
    "identifierName": "Identifier name",
    "identifierUrlTemplate": "Link template",
    "identifierUrlTemplateHint": "Used to link identifier values to a website. '{value}' is replaced with the identifier's value.",
    "hiddenFromSidebar": "Hidden from sidebar",
    "showInSidebar": "Show in sidebar",
    "hideFromSidebar": "Hide from sidebar",
    "sidebarVisibilityFailed": "Could not change sidebar visibility"
  },
  "SelectionToolbar": {
    "selectAll": "Select all",
    "selectVisible": "Select visible",
    "selectNone": "Select none",
    "invertSelection": "Invert selection",
    "selectedBooks": "{count, plural, one {# book} other {# books}} <sel>selected</sel>",
    "actions": "Actions",
    "addToCollection": "Add to Collection",
    "addToSeries": "Add to Series",
    "deleteTitle": "Delete {count, number} book(s)?",
    "deleteDescription": "This cannot be undone.",
    "cancelSelection": "Stop selecting"
  },
  "BookActions": {
    "bulkCoverColors": {
      "title": "Set cover colors",
      "description": "Give all {count, plural, one {# selected book} other {# selected books}} the same pair of cover colors.",
      "copyFrom": "Copy the colors from",
      "fromSelection": "Colors already in the selection",
      "apply": "Apply to all",
      "resetAll": "Reset all to default",
      "applied": "Cover colors set on {count, plural, one {# book} other {# books}}",
      "failed": "Could not set cover colors"
    },
    "openFullPage": "Open full page",
    "search": "Search...",
    "addToCollection": "Add to collection",
    "editCollections": "Edit collections",
    "newCollection": "New collection...",
    "removeFromCollection": "Remove from collection",
    "addToSeries": "Add to series",
    "editSeries": "Edit series",
    "newSeries": "New series...",
    "removeFromSeries": "Remove from series",
    "addTag": "Add tag",
    "editTags": "Edit tags",
    "newTag": "New tag...",
    "removeTag": "Remove tag",
    "editAuthors": "Edit authors",
    "newAuthor": "Add author {input}",
    "editNarrators": "Edit narrators",
    "newNarrator": "Add narrator {input}",
    "editTranslators": "Edit translators",
    "newTranslator": "Add translator {input}",
    "setStatus": "Set status",
    "upgradeEpub": "Upgrade EPUB",
    "clearCache": "Clear cache",
    "recomputeAlignmentReports": "Recompute alignment report",
    "recomputeAlignmentReportsDone": "Recomputed {count, number} alignment report(s)",
    "recomputeAlignmentReportsFailed": "Failed to recompute alignment reports",
    "merge": "Merge books",
    "mergeInto": "Merge into",
    "deleteTitle": "Delete {count, plural, one {# book} other {# books}}?",
    "deleteDescription": "Files in your assets folder will be deleted. This cannot be undone.",
    "deleteKeepsReferences": "Files in your watch folders (reference imports) are left on disk.",
    "deleteConfirm": "Are you sure you want to delete <strong>{title}</strong>?",
    "deleteConfirmByAuthor": "Are you sure you want to delete <strong>{title}</strong> by {author}?",
    "deleteConfirmMany": "Are you sure you want to delete these <strong>{count, number}</strong> books?",
    "deleteRemainingFiles": "These files will remain on disk:",
    "deletePreventReimport": "{count, plural, one {Prevent this book from being re-imported} other {Prevent these books from being re-imported}}",
    "clearCacheTitle": "Clear cache for {count, number} book(s)?",
    "clearCacheDescription": "Deletes processed audio, transcripts and alignment data from the cache. Source files are kept.",
    "clearCacheMeasuring": "Measuring the cache…",
    "clearCacheEmpty": "Nothing is cached for {count, plural, one {this book} other {these books}}.",
    "clearCacheUsage": "This frees {size}.",
    "processTitle": "Begin processing {count, number} book(s)?",
    "processDescription": "Starts the audiobook processing pipeline for the selected books.",
    "upgradeTitle": "Upgrade EPUB for {count, number} book(s)?",
    "upgradeDescription": "Converts EPUB 2 files to EPUB 3 in place.",
    "upgradeStarted": "EPUB upgrade started",
    "mergeTitle": "Merge {target1} + {target2}?",
    "mergeSuccess": "Books merged successfully",
    "mergeFailed": "Failed to merge books",
    "mergeDescription": "The other selected books are merged into this one and then deleted. This cannot be undone.",
    "relocateToInternal": "Relocate to internal storage",
    "relocateToInternalTitle": "Relocate {count, number} book(s) to internal storage?",
    "relocateToInternalDescription": "Transfers external reference-mode files into the library's internal asset directory. An ignore rule is added for the original location so the scanner won't re-import it.",
    "relocateToInternalSuccess": "Files relocated to internal storage",
    "relocateToInternalFailed": "Failed to relocate files",
    "relocateModeCopy": "Copy (keep originals)",
    "relocateModeMove": "Move (delete originals)",
    "relocateModeHardlink": "Hard link (share disk blocks)",
    "relocateModeLabel": "Transfer mode",
    "addToShelf": "Add to shelf",
    "newShelf": "New shelf...",
    "addedToShelf": "Added {count, number} book(s) to {name}",
    "addToShelfFailed": "Failed to add to shelf",
    "clearStatus": "Clear status",
    "editShelves": "Edit shelves",
    "removedFromShelf": "Removed {count, number} book(s) from {name}",
    "processingUnavailable": "Not available for: {books}",
    "updateShelfFailed": "Failed to update shelf",
    "importMetadataEach": "Import metadata one by one",
    "addMetadataAutomatically": "Add metadata automatically",
    "bulkMetadataImport": {
      "title": "Add metadata automatically",
      "description": "Search for {count, plural, one {# selected book} other {# selected books}} and fill in the fields that are empty. Fields that already have a value stay as they are.",
      "threshold": "{provider}: {confidence} or better",
      "changeInSettings": "<link>Change this in settings</link>",
      "start": "Start",
      "stop": "Stop",
      "progress": "{done, number} of {count, number} books",
      "summary": "{applied, plural, one {# book updated} other {# books updated}}, {review, plural, one {# to look at} other {# to look at}}",
      "review": "Review {count, plural, one {# book} other {# books}}",
      "status": {
        "pending": "Waiting",
        "running": "Searching",
        "applied": "{count, plural, =0 {Nothing to fill in} one {# field filled in} other {# fields filled in}}",
        "unsure": "No confident match",
        "noMatch": "Not found",
        "failed": "Failed",
        "notSearched": "Not searched"
      }
    }
  },
  "ShelfPage": {
    "breadcrumb": "Shelves",
    "emptyShelf": "This shelf is empty",
    "adjustFilters": "Try adjusting your search or filters",
    "goToAllShelves": "All shelves"
  },
  "ShelvesPage": {
    "title": "Shelves",
    "emptyShelf": "This shelf is empty",
    "adjustFilters": "Try adjusting your search or filters",
    "selectAShelf": "Select a shelf to view its books"
  },
  "CollectionPage": {
    "breadcrumb": "Collections",
    "goToAllCollections": "All collections",
    "emptyCollection": "This collection is empty",
    "adjustFilters": "Try adjusting your search or filters"
  },
  "ShelfFilterEditor": {
    "condition": "Condition",
    "andGroup": "AND group",
    "orGroup": "OR group",
    "addCondition": "Add condition",
    "add": "Add",
    "and": "AND",
    "or": "OR",
    "not": "NOT",
    "allMatch": "all match",
    "anyMatch": "any match",
    "mustNotMatch": "must not match",
    "loadingPreview": "Loading preview...",
    "completeFilter": "Complete the filter to see preview",
    "noMatches": "No books match this filter",
    "matchCount": "{count, plural, one {# book matches} other {# books match}}",
    "to": "to",
    "axisDimension": "Axis...",
    "qualifier": {
      "overall": "Overall",
      "anyType": "Any type",
      "anyRole": "Any role",
      "mainSeries": "Main series"
    },
    "countToggle": "Filter by how many",
    "noItemsFound": "No items found",
    "commaSeparatedValues": "Comma-separated values...",
    "enterValue": "Enter value...",
    "selectTags": "Search tags...",
    "selectCollections": "Search collections...",
    "selectSeries": "Search series...",
    "selectCreators": "Search creators...",
    "selectStatuses": "Search statuses...",
    "selectStatus": "Select status...",
    "selectMediaType": "Select...",
    "searchFormats": "Search formats...",
    "operators": {
      "is": "is",
      "isNot": "is not",
      "contains": "contains",
      "notContains": "does not contain",
      "startsWith": "starts with",
      "endsWith": "ends with",
      "greaterThan": "greater than",
      "lessThan": "less than",
      "greaterOrEqual": "at least",
      "lessOrEqual": "at most",
      "between": "between",
      "before": "before",
      "after": "after",
      "includes": "includes any of",
      "includesAll": "includes all of",
      "excludes": "excludes",
      "isAnyOf": "is any of",
      "isNoneOf": "is none of",
      "isEmpty": "is empty",
      "isNotEmpty": "is not empty",
      "count": "Count"
    },
    "numericPlaceholders": {
      "rating": "Rating...",
      "duration": "Seconds...",
      "pageCount": "Pages...",
      "fileSize": "Bytes...",
      "default": "Value..."
    },
    "units": {
      "sec": "sec",
      "pages": "pages",
      "bytes": "bytes"
    },
    "fieldGroups": {
      "text": "Text",
      "dates": "Dates",
      "review": "Ratings & Reviews",
      "relations": "Relations",
      "creators": "Authors / Creators",
      "media": "Media & Size",
      "alignment": "Alignment"
    },
    "duplicate": "Duplicate",
    "pickValue": "Pick a value",
    "presets": "Quick add",
    "preset": {
      "highlyRated": "Highly rated (4+)",
      "audiobooksOnly": "Audiobooks only",
      "ebooksOnly": "Ebooks only",
      "hasReadaloud": "Has readaloud",
      "hasReview": "Has review",
      "unrated": "Unrated",
      "longBooks": "Long books (300+ pages)",
      "authorIsNarrator": "Author is the narrator"
    },
    "durationHours": "h",
    "durationMinutes": "m",
    "fileSizeUnit": {
      "bytes": "B",
      "kb": "KB",
      "mb": "MB",
      "gb": "GB"
    },
    "selectValues": "Search values..."
  },
  "ShelfFilterIssues": {
    "retiredField": "<field>{old}</field> is no longer available. Use <field>{new}</field> instead.",
    "retiredFieldNoReplacement": "<field>{old}</field> is no longer available.",
    "unknownField": "{field} is not a field this version of Storyteller knows.",
    "invalidCondition": "The condition on <field>{field}</field> is no longer valid: {message}",
    "unparseable": "The stored filter could not be read.",
    "retiredFieldShort": "is no longer available.",
    "unknownFieldShort": "is not a field this version of Storyteller knows.",
    "shelfBroken": "This shelf's filter needs an update",
    "openToFix": "Open the shelf to fix it.",
    "editShelf": "Edit shelf",
    "useReplacement": "Use <field>{new}</field>",
    "fixConditions": "Fix the highlighted conditions to see a preview"
  },
  "ShelfEditor": {
    "editTitle": "Edit Shelf",
    "createTitle": "Create Shelf",
    "editDescription": "Update your shelf settings.",
    "createDescription": "Create a shelf with dynamic filters or manual selection.",
    "name": "Name",
    "namePlaceholder": "My Shelf",
    "nameRequired": "Name is required",
    "description": "Description",
    "descriptionPlaceholder": "Optional description...",
    "iconAndColor": "Icon & Color",
    "bookSelection": "Book Selection",
    "clearFilter": "Clear filter",
    "dynamicFilter": "Dynamic Filter",
    "manual": "Manual",
    "clearSelection": "Clear selection",
    "sortAndLimit": "Sort & Limit",
    "sortBy": "Sort by",
    "limit": "Limit",
    "limitAll": "All",
    "searchBooks": "Search by title or author...",
    "noBooksFound": "No books found",
    "searchToAdd": "Search to add books to this shelf",
    "orderBy": {
      "createdAt": "Date Added",
      "updatedAt": "Date Updated",
      "title": "Title",
      "publicationDate": "Publication Date",
      "releaseDate": "Release Date",
      "rating": "Rating"
    },
    "orderDirection": {
      "desc": "Descending",
      "asc": "Ascending"
    }
  },
  "SeriesDialog": {
    "editTitle": "Edit Series",
    "createTitle": "Create Series",
    "editDescription": "Update the series name, description, and reading order.",
    "createDescription": "Create a new series to group related books together.",
    "name": "Name",
    "namePlaceholder": "My Series",
    "nameRequired": "Name is required",
    "description": "Description",
    "descriptionPlaceholder": "Optional description...",
    "books": "Books",
    "booksInSeries": "Books in this series",
    "createBooksHint": "A series needs at least one book. Added books go to the end; drag them into numbered boxes to set the order.",
    "editBooksHint": "Drag a book into a numbered box, or type its number. Books can share a number, and boxes can be left empty.",
    "existingName": "A series named “{name}” already exists. These books will be added to it instead of creating a new series.",
    "similarName": "A series named “{name}” already exists. This will create a separate series with a nearly identical name.",
    "booksLoadError": "Couldn't load every book in this series.",
    "tryAgain": "Try again"
  },
  "SeriesOrderEditor": {
    "noNumber": "No number",
    "empty": "Empty",
    "hideRun": "· hide #{start}–{end}",
    "expandableRun": "#{start}–{end} empty · show",
    "expandableRunNext": "#{start}–{end} empty · show next {count}",
    "insertBox": "Insert empty box here (moves this and later books down one)",
    "insertBoxLabel": "Insert empty box at {box}, moving later books down one",
    "removeBox": "Remove this empty box (moves later books up one)",
    "removeBoxLabel": "Remove empty box {box}, moving later books up one",
    "moveBook": "Move {title}",
    "bookNumber": "Series number for {title}",
    "removeBook": "Remove from series",
    "removeBookLabel": "Remove {title} from series"
  },
  "SettingsPage": {
    "title": "Settings",
    "breadcrumb": "Settings",
    "preferences": "Preferences",
    "saveSettings": "Save settings",
    "exportSettings": "Export settings as JSON",
    "lockedSettings": "Some settings are managed via the configuration file and cannot be changed here.",
    "invalidScheduleInterval": "Enter a minute interval that divides evenly into an hour (like 15 or 30), or a whole number of hours that divides evenly into a day (like 120 or 1440 minutes).",
    "emptyCronExpression": "Enter a cron expression, or turn the schedule off.",
    "lockedSettingTooltip": "This setting is locked because it is managed via the settings configuration file.",
    "advanced": "Advanced",
    "settingsSavedSuccessfully": "Settings saved successfully",
    "failedToSaveSettings": "Failed to save settings",
    "searchSettings": "Search settings...",
    "formHasErrors": "{count, plural, one {# error} other {# errors}}",
    "sidebar": {
      "settings": "Configuration",
      "administration": "Administration",
      "noMatches": "No matches"
    },
    "changelog": {
      "title": "Changelog",
      "noChangelogEntriesFound": "No changelog entries found.",
      "loadMore": "Load more",
      "currentlyOn": "Currently on version {version} (latest: {latest})",
      "current": "current",
      "new": "new",
      "showBetaVersions": "Show beta versions",
      "hideBetaVersions": "Hide beta versions"
    },
    "tabs": {
      "files": {
        "title": "Files",
        "sections": {
          "importRules": {
            "title": "Import rules",
            "watchRulesDescription": "If you add a new book to these folders or change an existing one, Storyteller will import it.",
            "ignoreRulesDescription": "Storyteller will skip these paths during scans.",
            "description": "Storyteller can automatically import books placed in certain folders. You can configure that behavior here.",
            "defaultImportMode": "Default import mode",
            "defaultEpub2Strategy": "EPUB 2 conversion",
            "defaultEpub2StrategyTip": "Storyteller can only read EPUB 3, so EPUB 2 files are converted on import. Copy mode always converts the copy, whatever is chosen here.",
            "epub2Strategy": "EPUB 2 strategy",
            "epub2BackupSuffix": "Converted file suffix",
            "epub2BackupSuffixTip": "{placeholder} is replaced with the EPUB version of that file.",
            "defaultAudioStrategy": "Audiobook transcoding",
            "defaultAudioStrategyTip": "When you pick a codec below, audiobooks are transcoded to it when they're imported. Choose Skip, or leave the codec on Default, to import audio files untouched.",
            "audioStrategyNeedsCodec": "Nothing will be transcoded until you pick a codec below.",
            "audioStrategy": "Audiobook transcoding",
            "audioTranscodeSuffix": "Transcoded file suffix",
            "audioTranscodeSuffixTip": "Suffix that is added to the end of each transcoded file, placed alongside the original audiobook files.",
            "renameSuffixTitle": "Rename transcoded files?",
            "renameSuffixDescription": "Existing transcoded files use the suffix “{from}”. Rename them to “{to}”? Files whose new name already exists are left unchanged.",
            "renameSuffixConfirm": "Rename",
            "renameSuffixCancel": "Cancel",
            "renameSuffixSuccess": "{queued, plural, =0 {Nothing to rename} one {Renaming files for # book} other {Renaming files for # books}}",
            "renameSuffixError": "Could not rename the transcoded files",
            "codec": "Import codec",
            "codecDescription": "The codec that imported audiobooks are transcoded to.",
            "codecTip": "OPUS makes the smallest files, but it needs more processing power and does not play on Boox devices yet.",
            "codecDefault": "Default",
            "codecOpus": "OPUS",
            "codecMp3": "MP3",
            "codecAac": "AAC",
            "bitrate": "Audio bitrate",
            "bitrateDefault": "Default (32 Kb/s)",
            "mp3BitrateDefault": "Default",
            "parallelTranscodes": "Files to transcode at once",
            "parallelTranscodesTip": "Transcoding a file uses a single CPU core, so Storyteller transcodes several files at once instead.",
            "importMode": "Import mode",
            "importCollections": "Add to collections",
            "importCollectionsAdd": "Add collection",
            "noCollections": "No collections found.",
            "addWatchRule": "Add import rule",
            "addWatchRuleDescription": "Storyteller will scan this folder for new books.",
            "addIgnoreRule": "Add ignore rule",
            "addIgnoreRuleDescription": "Storyteller will skip this path during scans.",
            "searchWatchRules": "Search watch rules…",
            "noWatchRules": "No watch rules.",
            "noWatchRulesMatchSearch": "No watch rules match your search.",
            "searchIgnoreRules": "Search ignore rules…",
            "noIgnoreRules": "No ignore rules.",
            "noIgnoreRulesMatchSearch": "No ignore rules match your search.",
            "searchAutoIgnoreRules": "Search auto-ignore rules…",
            "autoIgnoreRulesDescription": "If a book isn't importing, search here for its path or title.",
            "autoIgnoreRulesTip": "Storyteller adds these when a book is relocated, backed up, or removed with re-import prevention.",
            "noAutoIgnoreRules": "No auto-ignore rules.",
            "noAutoIgnoreRulesMatchSearch": "No auto-ignore rules match your search.",
            "showingRules": "Showing {start, number}–{end, number} of {total, number}",
            "showingRulesTotal": "Showing {total, number} of {totalAuto, number}.",
            "watch": "Import",
            "ignore": "Ignore",
            "autoIgnore": "Auto-ignore",
            "pickFolderFirst": "Pick a folder first.",
            "duplicatePath": "A rule already exists for this path.",
            "addRule": "Add rule",
            "deleteRule": "Delete rule",
            "selectAll": "Select all",
            "clearSelection": "Clear",
            "deleteSelected": "Delete {count, number}",
            "previousPage": "Previous",
            "nextPage": "Next",
            "pageOf": "Page {page, number} of {total, number}",
            "noLinkedBook": "No linked book",
            "ignoreSources": {
              "config": "Config",
              "importRelocated": "Relocated",
              "importBackup": "Backup copy",
              "importPreventReimport": "Re-import prevention"
            }
          },
          "scanning": {
            "title": "Scanning",
            "description": "Scans look for new, changed, moved and missing files.",
            "scanNowLink": "Scan the library now",
            "enableScheduledScans": "Run scans on a schedule",
            "scanInterval": "Scan interval (minutes)",
            "showAdvancedCron": "Use a cron expression instead",
            "showSimpleInterval": "Use a simple interval instead",
            "cronExpression": "Cron expression",
            "cronExpressionTip": "Minute, hour, day, month, weekday. Evaluated in the server's timezone.",
            "cronHelper": "Cron expression reference (crontab.guru)"
          }
        }
      },
      "metadata": {
        "title": "Metadata",
        "sections": {
          "readBehavior": {
            "title": "Metadata from files",
            "description": "How scans apply metadata read from book files.",
            "tip": "Merge suits most libraries. If you also edit your books in another tool, such as Calibre or Audiobookshelf, pick Always override so those edits show up here."
          },
          "metadataProviders": {
            "title": "Metadata providers",
            "description": "Search these sources for metadata and covers from a book's page.",
            "tip": "Audnexus supplies audiobook details from Audible. Hardcover supplies book details, ratings and covers. Apple Books supplies covers.",
            "unavailable": "Not available on this server",
            "unavailableTip": "The metadata add-on could not be loaded. It ships for macOS, Linux and Windows on x64 and arm64.",
            "noTokenNeeded": "Ready",
            "tokenMissing": "Needs a token",
            "tokenSaved": "Token saved",
            "tokenFromConfig": "Token set in the config file",
            "tokenFromEnv": "Token set by HARDCOVER_API_TOKEN",
            "tokenUnreadable": "The saved token can no longer be read. Enter it again.",
            "tokenLabel": "API token",
            "tokenTip": "Find your token on hardcover.app under Settings, then API access. Storyteller checks it with Hardcover before saving it.",
            "tokenPlaceholder": "Paste your Hardcover token",
            "tokenReplacePlaceholder": "Paste a new token to replace the saved one",
            "tokenRejected": "Hardcover did not accept this token.",
            "tokenUnverified": "Could not reach Hardcover to check this token. Try again later.",
            "thresholdLabel": "Apply automatically from",
            "thresholdTip": "Add metadata automatically fills in empty fields from a match at this level or better without asking."
          },
          "defaultStatus": {
            "title": "Default status",
            "label": "Default status for new books",
            "none": "None (no status)"
          }
        }
      },
      "processing": {
        "title": "Processing",
        "sections": {
          "alignment": {
            "title": "Alignment",
            "autoAlign": "Align new books automatically",
            "autoAlignDescription": "Starts aligning a book as soon as it has both an ebook and an audiobook.",
            "autoAlignTip": "Applies when a book is added with both formats, or when its second format is added later. Books that are already in your library aren't queued when you turn this on.",
            "autoExclude": "Skip front and back matter automatically",
            "autoExcludeDescription": "Covers, contents, copyright pages and indexes are left out.",
            "tabLocal": "On this server",
            "tabRemote": "On another server",
            "ctcDevice": "Device",
            "ctcDeviceDescription": "Pick CPU if alignment crashes.",
            "ctcEngine": "Transcription location",
            "ctcEngines": {
              "ctc-local": {
                "label": "On this server",
                "description": "Runs on the machine hosting Storyteller."
              },
              "ctc-server": {
                "label": "On another server",
                "description": "Offloads the analysis step to an estie server on a (hopefully!) faster machine, for example a PC with a GPU. Start one there with npx estie@latest serve."
              }
            },
            "ctcServerUrl": "Server URL",
            "ctcServerUrlDescription": "e.g. http://192.168.1.19:8765",
            "ctcServerApiKey": "API key",
            "ctcServerApiKeyDescription": "Key provided when starting the server.",
            "ctcServerTest": "Test connection",
            "ctcServerConnected": "Connected, runs on {device}",
            "ctcServerUnreachable": "Could not reach the server",
            "ctcDevices": {
              "auto": "Auto",
              "cpu": "CPU",
              "webgpu": "GPU (WebGPU)",
              "cuda": "GPU (CUDA)",
              "dml": "GPU (DirectML)",
              "mlx": "GPU (Apple Silicon)"
            },
            "ctcModel": "Model",
            "ctcModelLanguages": "Available for {languages}.",
            "ctcDtype": "Precision",
            "ctcDtypeDescription": "On GPU we automatically use half precision for faster transcription, unless you pick full precision. This shouldn't really matter for alignment quality.",
            "ctcDtypes": {
              "auto": "Automatic",
              "fp32": "Full precision",
              "fp16": "Half precision"
            },
            "ctcBatchSize": "Chunks per batch",
            "ctcBatchSizePlaceholder": "Automatic",
            "ctcBatchSizeDescription": "Higher is faster on a GPU and uses more memory.",
            "ctcModels": {
              "mms": "MMS only",
              "quartznet15x5": "Automatic",
              "citrinet256": "Citrinet 256",
              "citrinet512": "Citrinet 512",
              "citrinet1024": "Citrinet 1024"
            },
            "autoExcludeTip": "Chapters that are only sometimes narrated, like forewords and dedications, are still aligned and flagged in the report. You can include or exclude any chapter from the report.",
            "ctcModelTip": "Automatic uses QuartzNet when there is a model for the book's language, and MMS when there isn't.",
            "ctcDtypeTip": "Automatic uses half precision on a GPU and full precision on a CPU.",
            "ctcBatchSizeTip": "How many pieces of audio the model looks at in one go. This only matters once alignment is already fast."
          },
          "readaloud": {
            "title": "Readaloud",
            "description": "Where new readaloud files are saved for books that were not uploaded through the web client.",
            "locationType": "Location type",
            "locationTypeSuffix": "Alongside input with a suffix",
            "locationTypeSiblingFolder": "Alongside input in a folder",
            "locationTypeCustomFolder": "In a custom folder",
            "locationTypeInternal": "In the Storyteller internal folder",
            "cleanCacheAfterReadaloud": "Clean up cache after alignment",
            "cleanCacheAfterReadaloudDescription": "Saves disk space, but re-aligning a book later starts from scratch.",
            "previewLabel": "Saved as",
            "cleanCacheAfterReadaloudTip": "Removes processed audio, transcripts and alignment data once a readaloud is created. Leave this off to re-align books later without transcribing them again.",
            "clearCacheLink": "Clear the cache now"
          }
        }
      },
      "server": {
        "title": "Server",
        "sections": {
          "identity": {
            "title": "Server identity",
            "libraryName": "Library name",
            "webUrl": "Web URL",
            "webUrlDescription": "Used in emails, the OPDS feed, device pairing and OAuth sign-in.",
            "serverIcon": "Server icon",
            "serverIconDescription": "Shown in clients that connect to this server, and used as the favicon.",
            "serverIconUpload": "Upload icon",
            "serverIconReplace": "Replace icon",
            "serverIconRemove": "Remove",
            "serverIconError": "Could not upload that image"
          },
          "auth": {
            "title": "Authentication",
            "providerType": "Provider type",
            "providerTypeBuiltIn": "Built-in",
            "providerTypeCustom": "Custom",
            "provider": "Provider",
            "name": "Name *",
            "type": "Provider type",
            "typeOidc": "OIDC",
            "typeOauth": "OAuth",
            "callbackUrl": "Set callback URL to",
            "webUrlNeeded": "Fill in the Web URL first, including https:// or http://. Your provider sends people back to that address after they sign in.",
            "webUrlNeededLink": "Go to Web URL",
            "issuer": "Issuer",
            "issuerRequired": "(required for some providers)",
            "issuerCustomRequired": "*",
            "issuerPlaceholder": "https://auth.example.com",
            "clientId": "Client ID *",
            "clientSecret": "Client secret *",
            "addProvider": "Add provider",
            "allowRegistration": "Allow registration",
            "allowRegistrationDescription": "Automatically create accounts for new users from this provider.",
            "groupPermissions": "Group permissions",
            "groupPermissionsDescription": "Map OIDC groups to permissions. If specified, users not in any listed group will be denied access.",
            "groupName": "Group name",
            "permissions": "Permissions",
            "adminPreset": "Admin",
            "basicPreset": "Basic",
            "addGroup": "Add group",
            "disablePasswordLogin": "Disable password login",
            "disablePasswordLoginDescriptionEnabled": "Only allow login via configured authentication providers. Most OPDS clients do not support OAuth.",
            "disablePasswordLoginDescriptionDisabled": "Requires an auth provider with a group that can change server settings."
          },
          "upload": {
            "title": "Upload",
            "overriddenWarning": "Your max chunk size is overridden via the environment variable STORYTELLER_MAX_UPLOAD_CHUNK_SIZE. Change that environment variable to change the value, or unset it to configure the value here.",
            "enableMaxChunkSize": "Enable max chunk size",
            "enableMaxChunkSizeDescription": "Only enable this if you're running into maximum request size issues with your reverse proxy or hosting provider.",
            "maxChunkSize": "Max chunk size (bytes)",
            "maxChunkSizeTip": "The default of 100 MB is Cloudflare's maximum request size."
          },
          "email": {
            "title": "Email",
            "description": "Used for invitations and password resets.",
            "smtpHost": "SMTP host",
            "smtpPort": "SMTP port",
            "smtpFrom": "SMTP from address",
            "smtpUsername": "SMTP username",
            "smtpPassword": "SMTP password",
            "connectionSecurity": "Connection security",
            "connectionStarttls": "STARTTLS",
            "connectionTls": "TLS",
            "rejectSelfSigned": "Reject self-signed TLS certs",
            "connectionSecurityTip": "STARTTLS upgrades a plain connection to TLS. If you get an error about the TLS version, try STARTTLS."
          },
          "opds": {
            "title": "OPDS",
            "tip": "OPDS is an open standard for publishing ebook catalogs that reader apps can subscribe to.",
            "enabled": "Enable OPDS",
            "enabledDescription": "Lets compatible readers browse and download your library.",
            "pageSize": "Page size",
            "formats": "Formats",
            "formatsTip": "Determine which formats appear in the OPDS feed.",
            "formatReadaloud": "Readaloud",
            "formatEbook": "Ebook",
            "formatAudiobook": "Audiobook",
            "sort": "Default order",
            "sortTip": "Used for All Books and other lists without an order of their own. Series keep their reading order, ratings list the highest first, and shelves keep the order you set. Readers that support OPDS facets can pick a different order.",
            "sortDirection": "Direction",
            "sortAsc": "Ascending",
            "sortDesc": "Descending",
            "urlsTitle": "Feed URLs",
            "urlV1": "OPDS 1.2 (widest support)",
            "urlV2": "OPDS 2.0 (JSON)"
          },
          "updates": {
            "title": "Updates",
            "description": "Storyteller Server app {version}",
            "channelLabel": "Update channel",
            "channelStable": "Stable",
            "channelStableDescription": "Only stable releases. Preview versions are never installed automatically.",
            "channelBeta": "Beta",
            "channelBetaDescription": "Beta and release-candidate versions, plus every stable release. Switching back to Stable will not downgrade you, you will need to manually install the latest stable version.",
            "channelEdge": "Latest",
            "channelEdgeDescription": "Every release, including alpha and experimental builds. Switching back to Stable or Beta will not downgrade you, you will need to manually install the latest stable or beta version.",
            "channelSaveFailed": "Could not save the update channel",
            "checkNow": "Check for Updates…"
          }
        }
      },
      "users": {
        "title": "Users",
        "permissions": {
          "admin": "Admin",
          "basic": "Basic",
          "save": "Save permissions",
          "bookCreate": "Upload new books",
          "bookRead": "See book info",
          "bookProcess": "Manage book syncing",
          "bookDownload": "Download synced books",
          "bookList": "List all books",
          "bookDelete": "Delete books",
          "bookUpdate": "Change book info",
          "collectionCreate": "Create collections",
          "inviteList": "See user invites",
          "inviteDelete": "Delete user invites",
          "userCreate": "Invite new users",
          "userList": "List all users",
          "userRead": "See other users' info",
          "userDelete": "Delete users",
          "userUpdate": "Update other users' permissions",
          "settingsUpdate": "Change server settings",
          "createCollections": "Create collections",
          "userPasswordReset": "Reset user passwords"
        },
        "sections": {
          "users-invites": {
            "title": "Invites",
            "description": "Manage pending invitations to your server.",
            "invites": "Invites",
            "email": "Email",
            "inviteUser": "Invite user",
            "inviteSent": "Invite sent.",
            "inviteAnother": "Invite another user",
            "inviteFailed": "Invite failed",
            "inviteFailedDescription": "Something went wrong when sending the invite. Check the server logs for more information.",
            "inviteFailedButton": "Try again",
            "enablePasswordLogin": "Enable password login to invite users by email",
            "createInvite": "Create invite"
          },
          "users-list": {
            "title": "Users",
            "description": "Manage your users.",
            "sendPasswordReset": "Send password reset",
            "passwordResetSent": "Password reset link sent to {email}",
            "passwordResetFailed": "Could not send the password reset link"
          }
        }
      },
      "maintenance": {
        "title": "Maintenance",
        "sections": {
          "scan": {
            "title": "Library scan",
            "description": "Will re-read every import path and all book metadata, even for unchanged files.",
            "scanLibrary": "Scan library",
            "cancelScan": "Cancel scan",
            "scanRunning": "Scan in progress ({source})",
            "scheduleLink": "Change the scan schedule"
          },
          "caches": {
            "title": "Caches",
            "description": "Cached files. Can be removed without losing data to save space, but may make some operations to take longer.",
            "measuring": "Measuring…",
            "processing": {
              "title": "Processing",
              "description": "Kept so books can be re-aligned without transcribing them again.",
              "books": "{count, plural, =0 {No books} one {# book} other {# books}}",
              "emissions": "Emissions",
              "clear": "Clear",
              "confirmTitle": "Clear the processing cache?",
              "confirmDescription": "Deletes {size} of emissions. Re-aligning a book afterwards starts from scratch. Original files are left untouched.",
              "confirm": "Clear cache",
              "success": "Cleared the processing cache",
              "error": "Could not clear the processing cache",
              "autoCleanLink": "Clean up automatically after alignment"
            },
            "legacyProcessing": {
              "title": "Legacy artifacts",
              "description": "Processing artifacts from older versions of Storyteller. Can be safely deleted.",
              "books": "{count, plural, =0 {No books} one {# book} other {# books}}",
              "transcodedAudio": "Transcoded audio",
              "transcriptions": "Transcriptions",
              "clear": "Clear",
              "confirmTitle": "Clear legacy artifacts?",
              "confirmDescription": "Deletes {size} of transcoded audio and transcriptions. Original files are left untouched.",
              "confirm": "Clear cache",
              "success": "Cleared legacy artifacts",
              "error": "Could not clear legacy artifacts"
            },
            "images": {
              "title": "Images",
              "description": "Resized covers and other images.",
              "files": "{count, plural, =0 {No files} one {# file} other {# files}}",
              "clear": "Clear",
              "confirmTitle": "Clear the image cache?",
              "confirmDescription": "Deletes {size} of resized images. Covers load a little slower until they are resized again.",
              "confirm": "Clear cache",
              "success": "Cleared the image cache",
              "error": "Could not clear the image cache"
            },
            "uploads": {
              "title": "Unfinished uploads",
              "description": "Uploads that started more than a day ago and never finished.",
              "files": "{count, plural, =0 {None} one {# upload} other {# uploads}}",
              "clear": "Delete",
              "confirmTitle": "Delete unfinished uploads?",
              "confirmDescription": "Deletes {size} of partly uploaded files. Uploads started in the last day are kept.",
              "confirm": "Delete uploads",
              "success": "Deleted unfinished uploads",
              "error": "Could not delete unfinished uploads"
            }
          },
          "transcodeAll": {
            "title": "Bulk re-transcode",
            "description": "Applies the audio import settings from Files to every audiobook in the library. Files that already use the target encoding are left alone.",
            "button": "Re-transcode all",
            "queueLink": "View the queue",
            "gatedHint": "Nothing will be transcoded until an import strategy and codec are chosen.",
            "importSettingsLink": "Open the import settings",
            "confirmTitle": "Re-transcode every audiobook?",
            "confirmDescription": "Queues a transcode job for every audiobook in the library, using the current import settings. Depending on the strategy, audio files will be modified or replaced. Files already in the target encoding are not re-encoded.",
            "confirm": "Re-transcode all",
            "success": "{enqueued, plural, =0 {Nothing to transcode} one {Queued # book for transcoding} other {Queued # books for transcoding}}; {skipped, plural, =0 {nothing skipped} one {# book skipped: already queued} other {# books skipped: already queued}}",
            "error": "Could not queue the transcode jobs"
          },
          "leftovers": {
            "title": "Leftover files",
            "description": "Files that are in Storyteller's assets directory, but aren't referenced by any book.",
            "measuring": "Measuring…",
            "folders": {
              "title": "Orphaned book folders",
              "description": "Folders accidentally left behind in the assets directory, or you put there with your grubby hands",
              "summary": "{count, plural, =0 {None} one {# folder} other {# folders}}",
              "show": "Show folders",
              "hide": "Hide folders",
              "empty": "Empty",
              "deleteOne": "Delete {name}",
              "deleteAll": "Delete",
              "confirmOneTitle": "Delete this folder?",
              "confirmOneDescription": "Deletes \"{name}\" and the {size} inside it. This cannot be undone.",
              "confirmAllTitle": "Delete leftover folders?",
              "confirmAllDescription": "Deletes {count, plural, one {# folder} other {# folders}} with {size} of processing files and covers. Folders that still hold book files are kept. This cannot be undone.",
              "confirm": "Delete",
              "success": "{count, plural, one {Deleted # folder} other {Deleted # folders}}",
              "error": "Could not delete the folders",
              "bookFiles": "Book files",
              "confirmOneBookFilesDescription": "Deletes \"{name}\" and the {size} inside it, including ebook, audio or readaloud files that are not in your library. This may be the only copy. This cannot be undone."
            },
            "images": {
              "title": "Unused images",
              "description": "Stored images that no book or setting uses.",
              "summary": "{count, plural, =0 {None} one {# image} other {# images}}",
              "delete": "Delete",
              "confirmTitle": "Delete unused images?",
              "confirmDescription": "Deletes {size} of images nothing uses. This cannot be undone.",
              "confirm": "Delete",
              "success": "{count, plural, one {Deleted # image} other {Deleted # images}}",
              "error": "Could not delete the images"
            }
          },
          "logs": {
            "title": "Server logs",
            "description": "Log files are deleted automatically after the retention period set on the logs page.",
            "summary": "{count, plural, =0 {No log files} one {# log file} other {# log files}}",
            "delete": "Delete all",
            "confirmTitle": "Delete all server logs?",
            "confirmDescription": "Deletes {size} of logs, including everything logged today. This cannot be undone.",
            "confirm": "Delete logs",
            "success": "Deleted the server logs",
            "error": "Could not delete the server logs",
            "viewLink": "View logs",
            "measuring": "Measuring…"
          },
          "pathRewrite": {
            "title": "Rewrite file paths",
            "description": "Update stored absolute file paths after moving your library or importing a database from another machine. Paths starting with the old prefix are rewritten to the new one.",
            "anchorMismatch": "This database was last used with data directory \"{anchor}\", but the server is now running with \"{current}\". Stored file paths may point to the old location.",
            "prefillFromAnchor": "Prefill old → new",
            "dismissAnchor": "Paths are fine — dismiss",
            "rewriteFrom": "Paths starting with",
            "rewriteTo": "Become paths starting with",
            "previewRewrite": "Preview",
            "previewing": "Previewing…",
            "previewFailed": "Failed to preview rewrite",
            "noMatches": "No stored paths match this prefix.",
            "matchSummary": "{count, number} matching · {existing, number} of {checked, number} checked targets exist",
            "applyRewrite": "Rewrite paths",
            "applyRewriteConfirm": "All matching paths in the database will be rewritten. A pre-rewrite backup is recommended.",
            "applyRewriteCount": "Rewrite {count, number} paths",
            "applying": "Rewriting…",
            "applyFailed": "Failed to rewrite paths",
            "applySucceeded": "Rewrote {count, number} paths"
          }
        }
      },
      "changelog": {
        "title": "Changelog"
      },
      "logs": {
        "title": "Logs",
        "noLogs": "No log entries found.",
        "searchLogs": "Search logs...",
        "allLevels": "All levels",
        "wrapLines": "Toggle line wrapping",
        "highlighting": "Toggle highlighting",
        "hideTime": "Hide timestamps",
        "showTime": "Show timestamps",
        "lineCount": "{count, number} lines",
        "enableDebug": "Enable debug logging",
        "disableDebug": "Disable debug logging",
        "follow": "Follow new logs",
        "scrollToBottom": "Scroll to bottom",
        "clearLogs": "Clear logs",
        "clearLogsConfirm": "This empties today's log file. New entries keep being written.",
        "logsCleared": "Logs cleared",
        "copyLogs": "Copy shown lines",
        "copied": "Copied {count, number} lines",
        "copyFailed": "Could not copy to the clipboard",
        "downloadLogs": "Download this day's log file",
        "lightPane": "Show logs on a light background",
        "darkPane": "Show logs on a dark background",
        "today": "Today",
        "selectDate": "Log day",
        "retention": "Keep logs for",
        "days": "days",
        "retentionDescription": "Log files older than this are deleted.",
        "diskUsage": "{size} on disk",
        "save": "Save",
        "retentionSaved": "Log retention saved",
        "retentionSaveFailed": "Failed to save log retention"
      },
      "queue": {
        "title": "Processing Queue",
        "pauseAll": "Pause all",
        "resumeAll": "Resume all",
        "jobTypes": {
          "bookTranscode": "Transcoding audio",
          "bookUpdateFiles": "Updating book files"
        },
        "subtitle": "{count, number} books currently processing or waiting.",
        "empty": "Nothing is processing right now.",
        "finishedTitle": "Finished jobs",
        "searchPlaceholder": "Search by title",
        "noFinished": "No finished jobs.",
        "previous": "Previous",
        "next": "Next",
        "untitled": "Untitled",
        "sortTitle": "Sort by",
        "sort": {
          "finishedAt": "Finished recently",
          "title": "Title A–Z",
          "status": "Status",
          "asc": "Ascending",
          "desc": "Descending"
        },
        "filtersTitle": "Filter by status",
        "status": {
          "all": "All",
          "RUNNING": "Running",
          "QUEUED": "Queued",
          "PAUSED": "Paused",
          "ERROR": "Error",
          "DONE": "Done",
          "CANCELED": "Canceled"
        },
        "detail": {
          "finished": "Finished {time}",
          "runTime": "Took {duration}",
          "remaining": "{duration} left"
        },
        "actions": {
          "reorder": "Reorder {title}",
          "resume": "Resume job",
          "pause": "Pause job",
          "cancel": "Cancel job",
          "alignmentReport": "Alignment report"
        },
        "toast": {
          "processing": "Processing",
          "paused": "Paused",
          "queued": "Queued",
          "openQueue": "Open the queue",
          "openBook": "Open the book",
          "cancelJob": "Cancel job",
          "popOut": "Pop out",
          "moveToSidebar": "Move to the sidebar",
          "pause": "Pause",
          "resume": "Resume",
          "moreActions": "More actions",
          "expand": "Expand",
          "minimize": "Minimize",
          "queuedSuffix": "+{count, number} queued",
          "ready": "{title} is ready",
          "open": "Open",
          "openReport": "Report",
          "grade": "Grade {grade}",
          "sentences": "{percent, number}% sentences",
          "audio": "{percent, number}% audio",
          "skipped": "{count, plural, one {# chapter skipped} other {# chapters skipped}}",
          "toCheck": "{count, plural, one {# chapter to check} other {# chapters to check}}",
          "notifyReadyTitle": "Book ready",
          "notifyReadyBody": "{title} has finished aligning.",
          "notifyReadyBodyGraded": "{title} has finished aligning with grade {grade}.",
          "failed": "{title} failed to process",
          "aBook": "A book"
        },
        "reorderHint": "Drag a book above the one that's running to start it next. The running book goes back to the queue and picks up where it left off.",
        "announce": {
          "instructions": "Press the space bar to pick up a book. Use the arrow keys to move it through the queue, then press the space bar again to drop it in its new position. Press escape to cancel. Moving a book above the one that's running starts it next.",
          "lifted": "Picked up {title}. Position {position, number} of {total, number}.",
          "moved": "{title} is now at position {position, number} of {total, number}.",
          "dropped": "Dropped {title} at position {position, number} of {total, number}.",
          "canceled": "Reordering canceled. {title} is back at position {position, number} of {total, number}."
        }
      },
      "backups": {
        "title": "Data & backups",
        "databaseTitle": "Database",
        "databaseDescription": "Download a snapshot of the live database or store a backup on the server.",
        "downloadDatabase": "Download database",
        "backUpNow": "Back up now",
        "backingUp": "Backing up…",
        "backupCreated": "Backup created",
        "backupFailed": "Failed to create backup",
        "noBackups": "No stored backups yet.",
        "downloadBackup": "Download backup",
        "deleteBackup": "Delete backup",
        "deleteBackupConfirm": "This backup file will be permanently deleted.",
        "deleteFailed": "Failed to delete backup",
        "scheduleTitle": "Scheduled backups",
        "scheduleDescription": "Automatically back up the database on a schedule. Old scheduled backups are pruned; manual backups are never touched.",
        "enableScheduledBackups": "Enable scheduled backups",
        "backupInterval": "Backup interval (minutes)",
        "cronExpression": "Cron expression",
        "showAdvancedCron": "Use a cron expression instead",
        "hideAdvancedCron": "Use a simple interval instead",
        "retention": "Backups to keep",
        "retentionDescription": "Older scheduled backups beyond this count are deleted after each run.",
        "saveSchedule": "Save schedule",
        "saving": "Saving…",
        "scheduleSaved": "Backup schedule saved",
        "scheduleSaveFailed": "Failed to save backup schedule",
        "developmentTitle": "Development",
        "developmentDescription": "Download a zip of the database, the most recently added books' files, and the images directory, for use with a development instance.",
        "downloadDevDump": "Download development dump",
        "devDumpDialogTitle": "Download development dump",
        "devDumpDialogDescription": "Load the zip into a development checkout with yarn dev:snapshot followed by its path. Books whose files aren't included will be marked missing on the startup scan.",
        "devDumpBookCountLabel": "Number of books",
        "devDumpBookCountHint": "The dump's database always includes every book; this only limits which books' files are included.",
        "devDumpDownload": "Download",
        "cancel": "Cancel"
      }
    },
    "onThisPage": "On this page"
  },
  "PreferencesPage": {
    "title": "Preferences",
    "settingsPage": "Settings",
    "savedSuccessfully": "Preferences saved",
    "failedToSave": "Failed to save preferences",
    "searchPreferences": "Search preferences...",
    "libraryDefault": {
      "setAsDefault": "Set as default for everyone",
      "isDefault": "Current default",
      "isDefaultValue": "Current default ({value})",
      "saved": "Saved as the default for all users",
      "cleared": "Removed the default for all users",
      "failed": "Couldn't save the default",
      "clearDefault": "Remove the default for everyone",
      "clearDefaultValue": "Remove the default for everyone ({value})",
      "restoreDefault": "Restore default",
      "restoreDefaultValue": "Restore default ({value})",
      "locked": "Set in config",
      "lockedHint": "This default is managed by the server config file and can't be changed here."
    },
    "sidebar": {
      "user": "Account",
      "preferences": "Personalization",
      "noMatches": "No matches"
    },
    "tabs": {
      "profile": {
        "title": "Profile",
        "sections": {
          "details": {
            "title": "Account details",
            "description": "Manage your account details.",
            "username": "Username",
            "email": "Email",
            "name": "Name",
            "changePassword": "Change password",
            "addPassword": "Add password",
            "save": "Save profile",
            "savedSuccessfully": "Profile saved",
            "failedToSave": "Failed to save profile",
            "usernameTaken": "That username is taken",
            "emailTaken": "That email belongs to another account"
          },
          "linkedAccounts": {
            "title": "Linked accounts",
            "description": "Manage your linked OAuth accounts.",
            "unlink": "Unlink",
            "linkWith": "Link with {provider}",
            "accountUnlinked": "Account unlinked",
            "failedToUnlink": "Failed to unlink account"
          }
        }
      },
      "devices": {
        "title": "Devices & tokens",
        "sections": {
          "pairDevice": {
            "title": "Other devices",
            "description": "Sign in to the Storyteller app on another device with a QR code.",
            "action": "Pair a device"
          },
          "kindle": {
            "title": "Send to Kindle",
            "description": "Storyteller can directly email your ebooks to your Kindle device. Requires an approved sender in your Amazon account.",
            "label": "Kindle email addresses",
            "namePlaceholder": "Name (e.g. Paperwhite)",
            "emailPlaceholder": "name@kindle.com",
            "add": "Add address",
            "remove": "Remove address",
            "default": "Default address",
            "setDefault": "Set as default",
            "senderLabel": "Approved sender",
            "senderHint": "Add this address to the approved senders in your Amazon account, under Personal document settings.",
            "notConfigured": "An Admin needs to set up email sending on this server to enable Send to Kindle."
          },
          "apiTokens": {
            "title": "API tokens",
            "description": "Use a token instead of your password in OPDS readers, scripts and other apps.",
            "create": "Create token",
            "createTitle": "New API token",
            "name": "Name",
            "namePlaceholder": "Kobo, Readest, backup script",
            "nameRequired": "Give the token a name",
            "access": {
              "reading": {
                "title": "Reading",
                "description": "Browse, download and sync progress. Works in OPDS readers."
              },
              "full": {
                "title": "Full access",
                "description": "Can do everything your account can, apart from changing how you sign in or managing tokens."
              }
            },
            "createdTitle": "Token created",
            "createdDescription": "Copy it now. You won't be able to see it again.",
            "copy": "Copy",
            "copied": "Token copied",
            "done": "Done",
            "failedToCreate": "Failed to create token",
            "expiration": {
              "label": "Expiration",
              "7d": "7 days",
              "30d": "30 days",
              "90d": "90 days",
              "1y": "1 year",
              "never": "No expiration"
            },
            "lastUsed": "Last used {when}",
            "neverUsed": "Never used",
            "expires": "Expires {when}",
            "expiresUnlessUsed": "Expires {when} unless used",
            "expired": "Expired {when}",
            "neverExpires": "Never expires",
            "revoke": "Revoke",
            "revokeTitle": "Revoke {name}?",
            "revokeDescription": "Anything using this token will be signed out.",
            "revoked": "Token revoked",
            "failedToRevoke": "Failed to revoke token"
          }
        }
      },
      "general": {
        "title": "General",
        "sections": {
          "language": {
            "title": "Language",
            "label": "Language",
            "systemDefault": "System default"
          },
          "view": {
            "title": "Default view",
            "description": "How your library is laid out by default.",
            "label": "View",
            "hint": "List and table views are coming soon.",
            "kinds": {
              "grid": "Grid",
              "list": "List",
              "table": "Table"
            }
          }
        }
      },
      "appearance": {
        "title": "Appearance",
        "sections": {
          "accent": {
            "title": "Accent & shell",
            "label": "Accent color",
            "hint": "Applies to buttons, highlights and the sidebar.",
            "useDefault": "Use default color",
            "custom": "Custom color",
            "shell": {
              "label": "Shell",
              "hint": "Light or dark sidebar",
              "lightOnly": "Light mode only",
              "options": {
                "paper": "Paper",
                "spine": "Spine"
              }
            }
          },
          "colorfulness": {
            "title": "Colorfulness",
            "label": "Color level",
            "levels": {
              "full": "Full",
              "minimal": "Minimal"
            }
          },
          "motion": {
            "title": "Motion",
            "label": "Layout animations",
            "hint": "When off, panels snap into place instantly.",
            "panelLabel": "Slide the detail panel open",
            "panelHint": "When off, the panel appears at full width instantly.",
            "panelTip": "Dragging the panel edge still animates."
          }
        }
      },
      "books": {
        "title": "Books",
        "sections": {
          "gridDisplay": {
            "title": "Grid display",
            "coverLabel": "Cover display",
            "coverOptions": {
              "auto": "Both covers",
              "ebook": "Ebook only",
              "audiobook": "Audiobook only"
            },
            "alignmentLabel": "Double cover style",
            "alignmentOptions": {
              "auto": "Tilted when unsynced",
              "straight": "Always straight"
            },
            "sizeLabel": "Card size",
            "sizeHint": "Smaller fits more books per row.",
            "sizeOptions": {
              "smallest": "Smallest",
              "small": "Small",
              "medium": "Medium",
              "large": "Large",
              "largest": "Largest"
            },
            "fitLabel": "Odd-shaped covers",
            "fitOptions": {
              "true-size": "True size",
              "stretch": "Stretch",
              "cover": "Zoom to fill",
              "contain": "Fit with backdrop"
            },
            "fitTip": "True size keeps the art's own shape, so it is only available when covers sit inside the card."
          },
          "opening": {
            "title": "Opening books",
            "label": "Open books in",
            "hint": "The full book page is always one more click away.",
            "options": {
              "panel": "Side panel",
              "page": "Book page"
            },
            "tip": "In the library's grid and list views a click always opens the side panel."
          },
          "detail": {
            "title": "Details display",
            "display": {
              "label": "Book display",
              "hint": "The flat cover falls back to your grid cover choice.",
              "options": {
                "3d": "3D book",
                "cover": "Flat cover"
              }
            },
            "view": {
              "hint": "Click the book to change the starting angle.",
              "label": "View",
              "options": {
                "cover": "Cover",
                "spine": "Spine",
                "pages": "Pages",
                "back": "Back",
                "hover": "Hover"
              }
            }
          },
          "ratingIcon": {
            "title": "Rating icon",
            "label": "Icon",
            "options": {
              "star": "Stars",
              "heart": "Hearts"
            }
          },
          "ratingDimensions": {
            "title": "Rating dimensions",
            "label": "Dimensions",
            "hint": "Each book can be scored 0-5 on every axis. The average of all these scores becomes its rating.",
            "add": "Add dimension",
            "placeholder": "Dimension name",
            "remove": "Remove dimension",
            "customize": "Customize",
            "example": "Example",
            "preview": "Preview"
          },
          "ratings": {
            "title": "Ratings"
          },
          "defaultStatus": {
            "title": "Default status",
            "label": "Default status for new books",
            "useLibraryDefault": "Use library default"
          }
        }
      }
    }
  },
  "AppSidebar": {
    "openNavigation": "Open navigation",
    "create": "Create new",
    "home": "Home",
    "books": "Books",
    "alignmentQuality": "Book Reports",
    "allBooks": "All books",
    "collections": "Collections",
    "allCollections": "All collections",
    "series": "Series",
    "library": "Library",
    "search": "Search",
    "settings": "Settings",
    "customize": "Customize sidebar",
    "documentation": "Documentation",
    "account": "Account & Preferences",
    "logout": "Logout",
    "theme": "Theme",
    "light": "Light",
    "dark": "Dark",
    "toggleTheme": "Toggle theme",
    "system": "System theme",
    "language": "Language",
    "localeChanger": {
      "en": "English",
      "fr": "French",
      "nl": "Dutch"
    },
    "switchToNew": "Try new interface",
    "hideCollections": "Hide all collections",
    "hideShelves": "Hide all shelves",
    "createNewCollection": "Create new collection",
    "createNewShelf": "Create new shelf",
    "editItem": "Edit",
    "removeFromSidebar": "Remove from sidebar",
    "seeAllCollections": "See all collections",
    "seeAllShelves": "See all shelves"
  },
  "CommandPalette": {
    "searchPlaceholder": "Search or run a command...",
    "empty": "No results",
    "createCollection": "Create collection",
    "createShelf": "Create shelf",
    "organizeHome": "Organize home",
    "continueReading": "Continue reading {title}",
    "switchToList": "Switch to list view",
    "switchToGrid": "Switch to grid view",
    "bookContext": "Book · {title}",
    "sectionActions": "Actions",
    "sectionCommands": "Commands",
    "sectionGoto": "Go to",
    "sectionBooks": "Books",
    "sectionSeries": "Series",
    "sectionCollections": "Collections",
    "sectionShelves": "Shelves",
    "sectionRecent": "Jump back in",
    "createShelfNamed": "Create shelf \"{name}\"",
    "createCollectionNamed": "Create collection \"{name}\"",
    "hintOpen": "Open",
    "hintOpenPage": "Open page",
    "hintOpenPanel": "Open panel",
    "hintClose": "Close"
  },
  "SidebarManager": {
    "add": "Add",
    "customize": "Customize sidebar",
    "title": "Edit sidebar",
    "description": "Reorder items, hide what you don't use, and add collections or shelves.",
    "available": "Add to sidebar",
    "addGroup": "New section",
    "newSection": "New section",
    "removeSection": "Remove section",
    "hideFromSidebar": "Hide from sidebar",
    "showInSidebar": "Show in sidebar",
    "editItem": "Edit",
    "hidden": "Hidden items",
    "hiddenEmpty": "Drag items here to hide them",
    "collection": "Collection",
    "shelf": "Shelf",
    "createShelf": "New shelf",
    "customizeHome": "Customize homepage",
    "moveSection": "Move section",
    "hideSection": "Hide section",
    "showSection": "Show section",
    "hiddenSections": "Hidden sections"
  },
  "BookDetailsPage": {
    "bookNotFound": "Book not found",
    "noDescriptionAvailable": "No description available",
    "coverColors": {
      "title": "Cover colors",
      "primary": "Primary",
      "secondary": "Secondary",
      "reset": "Reread from cover",
      "resetHint": "Drop the override and take both colors from the cover art again",
      "pickFromCover": "Pick a color from anywhere on screen",
      "formats": {
        "ebook": "From the ebook cover",
        "audiobook": "From the audiobook cover",
        "readaloud": "From the read-along cover"
      }
    },
    "cover": {
      "edit": "Edit cover",
      "uploadEbook": "Upload ebook cover",
      "uploadAudiobook": "Upload audiobook cover",
      "setDefaultPosition": "Set as default position",
      "savedDefaultPosition": "Saved default position",
      "resize": "Drag to resize the cover, double-click to reset",
      "oddShapeWarning": "That image is {width}x{height}, which is further from a normal cover shape than we can display. It will be cropped or letterboxed wherever it appears."
    },
    "narratedBy": "narrated by",
    "writtenBy": "by",
    "addAuthor": "Add author...",
    "addNarrator": "Add narrator...",
    "invalidLanguageCode": "Unknown language code",
    "deleteBook": "Delete book",
    "editing": "Editing…",
    "saveFailed": "Failed to save changes",
    "more": "+ {count, number} more",
    "review": {
      "title": "My rating & review",
      "addReview": "Add a review",
      "yourRating": "Your rating",
      "yourReview": "Your review",
      "reviewPlaceholder": "What did you think of this book?",
      "clear": "Clear",
      "ratePlaceholder": "Rate",
      "addAdvanced": "Add multidimensional rating",
      "removeAdvanced": "Remove multidimensional rating",
      "avg": "Avg",
      "useAverage": "use average",
      "revertManual": "Revert to {rating}",
      "overrideTitle": "Override multidimensional rating?",
      "overrideDescription": "Rating manually replaces your multidimensional rating with a single value.",
      "overrideConfirm": "Override",
      "apply": "Apply",
      "adjustScores": "Adjust scores",
      "addDimension": "Add {label}",
      "removeDimension": "Remove {label}",
      "refreshRatings": "Refresh ratings",
      "editRatings": "Edit ratings",
      "removeRating": "Remove the {source} rating"
    },
    "scan": {
      "title": "Scan",
      "scanning": "Scanning...",
      "cancelScan": "Cancel scan",
      "scanningComplete": "Scan complete",
      "scanningFailed": "Scan failed"
    },
    "downloads": {
      "download": "Download",
      "downloadReadaloud": "Download Readaloud",
      "downloadEbook": "Download Ebook",
      "downloadAudiobook": "Download Audiobook"
    },
    "series": {
      "notInAnySeries": "Not in any series",
      "seachOrCreateSeries": "Search or create series...",
      "addToSeriesTitle": "Add to series",
      "addToSeriesDescription": "Set this book's position in {series}.",
      "position": "Position",
      "positionPlaceholder": "e.g. 1",
      "positionHint": "Leave blank to add without a position.",
      "editPositionTitle": "Edit position",
      "editPositionDescription": "Change this book's position in {series}."
    },
    "collections": {
      "notInAnyCollections": "Not in any collections",
      "seachOrCreateCollection": "Search or create collection..."
    },
    "tags": {
      "notInAnyTags": "Not tags",
      "seachOrCreateTag": "Search or create tag..."
    },
    "fileInformation": {
      "addFile": "New file",
      "importFromServer": "Import from server",
      "upload": "Upload",
      "readaloud": "Readaloud",
      "ebook": "Ebook",
      "audiobook": "Audiobook",
      "title": "Files",
      "assetFolder": "Asset folder",
      "editAssetFolder": "Edit asset folder",
      "editAssetFolderDescription": "Change the name of this book's internal asset directory. Files will be moved to the new location.",
      "assetFolderLabel": "Folder name",
      "conflictOwnedByOther": "This folder name is already used by \"{title}\".",
      "conflictFilesExist": "The target folder already has files. Choose which to keep for each format.",
      "keepCurrent": "Keep current",
      "keepTarget": "Keep from target folder",
      "assetFolderUpdated": "Asset folder updated",
      "assetFolderBusy": "This book is being processed. Try again when it has finished."
    },
    "alignment": {
      "title": "Alignment",
      "queued": "Queued for alignment",
      "aligned": "Aligned",
      "processing": "Processing",
      "error": "Processing failed",
      "stopped": "Processing stopped",
      "unprocessed": "Unprocessed",
      "retry": "Retry",
      "createReadaloud": "Create readaloud",
      "lastAligned": "Last aligned",
      "alignedIn": "Aligned in",
      "estimatedRemaining": "{duration} left",
      "transcriptionEngine": "Alignment engine",
      "storytellerVersion": "Storyteller version"
    },
    "identifiers": {
      "title": "Identifiers",
      "edit": "Edit identifiers",
      "editDescription": "Manage the identifiers attached to the {format}.",
      "type": "Type",
      "value": "Value",
      "add": "Add identifier",
      "newType": "New type…",
      "newTypeName": "New type name",
      "invalidValue": "Doesn't look like a valid {name}",
      "empty": "No identifiers",
      "copied": "Copied",
      "copyValue": "Copy value",
      "openLink": "Open link"
    },
    "addContributor": "Add contributor",
    "moreByAuthor": "More by {name}",
    "moreInSeries": "More in {name}",
    "customize": {
      "action": "Customize sections",
      "title": "Customize sections",
      "description": "Reorder the sections of this page, or hide the ones you don't use.",
      "hidden": "Hidden sections",
      "hiddenEmpty": "Drag sections here to hide them",
      "reset": "Reset to default",
      "hide": "Hide section",
      "show": "Show section",
      "move": "Move section",
      "moreByAuthor": "More by author",
      "moreInSeries": "More in series"
    },
    "unsavedChanges": {
      "title": "You have unsaved changes",
      "description": "Save or discard them before leaving this book."
    },
    "metadataImport": {
      "open": "Import metadata",
      "title": "Import metadata",
      "region": "Audible store",
      "field": "Field",
      "none": "None",
      "expand": "Show more",
      "collapse": "Show less",
      "rating": "Rating",
      "narratedBy": "Narrated by {narrators}",
      "toggleEditions": "Show editions",
      "noEditions": "No editions",
      "anyEdition": "Any edition",
      "confidence": {
        "certain": "Certain match",
        "high": "Strong match",
        "medium": "Possible match",
        "low": "Weak match"
      },
      "noResults": "No results",
      "changeCount": "{count, plural, =0 {No fields will change} one {# field will change} other {# fields will change}}",
      "scopes": {
        "book": "Book",
        "ebook": "Ebook",
        "audiobook": "Audiobook",
        "readaloud": "Readaloud"
      },
      "step": "{index, number} of {count, number}",
      "skip": "Skip",
      "regionTip": "Audnexus looks books up in one Audible store at a time. Titles, narrators and release dates can differ between stores, so pick the store where this audiobook is sold.",
      "selectAllFrom": "Select everything from {source}",
      "result": "Result",
      "undoAll": "Undo every change",
      "undo": "Undo",
      "was": "Was {value}",
      "wasEmpty": "Was empty",
      "from": "From {source}",
      "edited": "Edited by you",
      "editValue": "Click to edit",
      "removeValue": "Remove {value}",
      "restore": "Put back",
      "hideResults": "Hide search results",
      "showResults": "Show search results",
      "seriesPosition": "Position in series",
      "applied": "Changes applied",
      "applyFailed": "Applying failed. Try again.",
      "applyAndNext": "Apply and next"
    },
    "coverImport": {
      "open": "Search covers",
      "refresh": "Search again",
      "textSide": "Book cover",
      "audioSide": "Audiobook cover",
      "currentCover": "Current cover",
      "noCandidates": "No covers found",
      "preview": "Open full size",
      "selectedCount": "{count, plural, =0 {No covers selected} one {# cover selected} other {# covers selected}}",
      "failed": "The cover could not be applied. Try again.",
      "noCover": "No cover yet",
      "keepCurrent": "Keep current cover",
      "keepNone": "Clear selection",
      "applied": "Covers updated"
    },
    "metadataProviders": {
      "unavailableTitle": "Metadata import is not available",
      "unavailableDescription": "This server could not load the metadata add-on.",
      "noToken": "Hardcover needs an API token. <link>Add one in settings</link>.",
      "tokenRejected": "Hardcover rejected the saved token. Update it in settings.",
      "rateLimited": "{provider} is getting too many requests. Wait a minute, then search again.",
      "searchFailed": "Searching {provider} failed. Try again in a moment."
    },
    "importDialog": {
      "metadata": "Metadata",
      "covers": "Covers",
      "metadataTitle": "Import metadata",
      "coversTitle": "Import covers",
      "experimental": "Experimental! Likely to change soon",
      "searchPlaceholder": "Title and author"
    }
  },
  "Common": {
    "Nouns": {
      "ebook": "{count, plural, one {Ebook} other {Ebooks}}",
      "audiobook": "{count, plural, one {Audiobook} other {Audiobooks}}",
      "readaloud": "{count, plural, one {Readaloud} other {Readalouds}}",
      "book": "{count, plural, one {Book} other {Books}}",
      "chapter": "{count, plural, one {Chapter} other {Chapters}}",
      "sentence": "{count, plural, one {Sentence} other {Sentences}}",
      "note": "{count, plural, one {Note} other {Notes}}",
      "transcription": "{count, plural, one {Transcription} other {Transcriptions}}",
      "transcript": "{count, plural, one {Transcript} other {Transcripts}}",
      "author": "{count, plural, one {Author} other {Authors}}",
      "narrator": "{count, plural, one {Narrator} other {Narrators}}",
      "creator": "{count, plural, one {Creator} other {Creators}}",
      "series": "{count, plural, one {Series} other {Series}}",
      "tag": "{count, plural, one {Tag} other {Tags}}",
      "collection": "{count, plural, one {Collection} other {Collections}}",
      "shelf": "{count, plural, one {Shelf} other {Shelves}}",
      "file": "{count, plural, one {File} other {Files}}"
    },
    "Duration": {
      "lessThanAMinute": "< 1 min",
      "minutes": "{minutes} min",
      "hours": "{hours} h",
      "hoursAndMinutes": "{hours} h {minutes} min",
      "approximate": "~{duration}",
      "compactHours": "{hours}h",
      "compactMinutes": "{minutes}m",
      "compactHoursAndMinutes": "{hours}h {minutes}m",
      "mostCompact": "{hours}:{minutes}:{seconds}"
    },
    "actions": {
      "save": "Save",
      "cancel": "Cancel",
      "edit": "Edit",
      "delete": "Delete",
      "add": "Add",
      "create": "Create",
      "back": "Back",
      "home": "Home",
      "scan": "Scan",
      "upload": "Upload",
      "merge": "Merge",
      "import": "Import",
      "replace": "Replace",
      "done": "Done",
      "discard": "Discard",
      "reset": "Reset",
      "remove": "Remove",
      "search": "Search",
      "select": "Select",
      "deselect": "Deselect",
      "confirm": "Confirm",
      "selectFolder": "Select folder",
      "download": "Download",
      "resetToDefaults": "Reset to defaults",
      "none": "None",
      "showMore": "Show more",
      "showLess": "Show less",
      "apply": "Apply",
      "close": "Close"
    },
    "states": {
      "saving": "Saving...",
      "deleting": "Deleting...",
      "creating": "Creating...",
      "loading": "Loading...",
      "processing": "Processing"
    },
    "fields": {
      "label": {
        "title": "Title",
        "authors": "Authors",
        "createdAt": "Date Added",
        "updatedAt": "Last Updated",
        "publicationDate": "Publication Date",
        "releaseDate": "Release Date",
        "userRating": "My Rating",
        "pageCount": "Page Count",
        "duration": "Duration",
        "fileSize": "File Size",
        "language": "Language",
        "alignmentConfidence": "Alignment Confidence",
        "alignmentGrade": "Alignment Grade",
        "alignmentPreviousGrade": "Previous Alignment Grade",
        "alignmentSentenceCoverage": "Sentence Coverage (%)",
        "alignmentAudioCoverage": "Audio Coverage (%)",
        "alignedAt": "Date Aligned",
        "alignedWith": "Alignment Engine",
        "alignedByStorytellerVersion": "Aligner Version",
        "lastRead": "Last Read",
        "readingPosition": "Reading Progress",
        "seriesPosition": "Series Position",
        "subtitle": "Subtitle",
        "description": "Description",
        "status": "Status",
        "tags": "Tags",
        "collections": "Collections",
        "series": "Series",
        "creators": "Other Creators",
        "identifiers": "Identifiers",
        "format": "Format",
        "review": "My Review",
        "search": "Search (any field)",
        "narrators": "Narrators",
        "translators": "Translators",
        "alignment": "Alignment"
      },
      "options": {
        "format": {
          "ebook": "Has ebook",
          "audiobook": "Has audiobook",
          "readaloud": "Has readaloud",
          "ebook-only": "Ebook only",
          "audiobook-only": "Audiobook only",
          "readaloud-only": "Readaloud only",
          "missing-readaloud": "Missing readaloud",
          "missing-files": "Missing files",
          "no-media": "No media"
        },
        "alignmentGrade": {
          "S": "S",
          "A": "A",
          "B": "B",
          "C": "C",
          "D": "D",
          "F": "F"
        },
        "alignmentPreviousGrade": {
          "S": "S",
          "A": "A",
          "B": "B",
          "C": "C",
          "D": "D",
          "F": "F"
        }
      },
      "short": {
        "title": "Title",
        "authors": "Authors",
        "createdAt": "Added",
        "updatedAt": "Updated",
        "publicationDate": "Year",
        "releaseDate": "Released",
        "userRating": "Rating",
        "pageCount": "Pages",
        "duration": "Dur.",
        "fileSize": "Size",
        "language": "Lang.",
        "alignmentConfidence": "Confidence",
        "alignmentGrade": "Grade",
        "alignmentPreviousGrade": "Prev. grade",
        "alignmentSentenceCoverage": "Sentences",
        "alignmentAudioCoverage": "Audio",
        "alignedAt": "Aligned",
        "lastRead": "Read",
        "readingPosition": "Progress",
        "seriesPosition": "Pos.",
        "narrators": "Narrators",
        "translators": "Translators",
        "creators": "Creators",
        "alignedWith": "Engine",
        "alignedByStorytellerVersion": "Version"
      },
      "retired": {
        "alignmentScore": "Alignment Score",
        "alignmentMissingSentences": "Missing Sentences",
        "alignmentMutedChapters": "Muted Chapters"
      }
    },
    "empty": {
      "noItemsFound": "No items found",
      "noResults": "No results",
      "noCollections": "No collections",
      "noSeries": "No series",
      "noTags": "No tags"
    },
    "importMode": {
      "reference": "Reference in place",
      "copy": "Copy to library",
      "move": "Move to library",
      "hardlink": "Hard link"
    },
    "metadataBehavior": {
      "merge": "Merge with existing",
      "keep": "Keep existing",
      "overwrite": "Overwrite from new file"
    },
    "selectedCount": "{count, number} <em>selected</em>",
    "outOf": "{count, number} of {total, number}",
    "units": {
      "pages": "{count, number} pages",
      "pagesShort": "{count, number} pp."
    }
  },
  "Labels": {
    "bookDetails": "Book Details",
    "narrators": "Narrators",
    "otherContributors": "Other Contributors",
    "downloads": "Downloads",
    "fileInformation": "File Information",
    "folder": "Folder",
    "selected": {
      "withInput": "Selected {input}",
      "plain": "Selected"
    },
    "importMode": {
      "modeDefault": "Default",
      "modeReference": "Reference in place",
      "modeReferenceHint": "Files stay where they are",
      "modeCopy": "Copy to library",
      "modeCopyHint": "A copy goes into the library",
      "modeMove": "Move to library",
      "modeMoveHint": "Files move into the library",
      "modeHardlink": "Hard link",
      "modeHardlinkHint": "A hard link is created in the library"
    },
    "metadata": {
      "fieldTitle": "Title",
      "fieldSubtitle": "Subtitle",
      "fieldDescription": "Description",
      "fieldLanguage": "Language",
      "fieldPublicationDate": "Publication date",
      "fieldCover": "Cover",
      "fieldAuthors": "Authors",
      "fieldNarrators": "Narrators",
      "fieldCreators": "Other creators",
      "fieldSeries": "Series",
      "fieldTags": "Tags",
      "modeDefault": "Default",
      "modeSkip": "Skip",
      "modeMerge": "Merge",
      "modeAlways": "Always override",
      "modeCustom": "Custom",
      "showAdvancedOverrides": "Show per-field settings",
      "showSimpleOverrides": "Use a single setting for all fields",
      "fieldIdentifiers": "Identifiers"
    },
    "create": {
      "withInput": "Create {input}"
    },
    "delete": {
      "withInput": "Delete {input}"
    },
    "update": {
      "withInput": "Update {input}",
      "plain": "Update"
    },
    "edit": {
      "withInput": "Edit {input}"
    },
    "add": {
      "withInput": "Add {input}"
    },
    "dateUpdated": "Date updated",
    "missing": "Missing",
    "epub2Strategy": {
      "strategyDefault": "Use default",
      "strategyBackupAndConvert": "Backup & rename",
      "strategyConvertAlongside": "Convert & rename",
      "strategyReplace": "Replace in place",
      "strategySkip": "Skip",
      "previewBefore": "Before",
      "previewAfter": "After",
      "previewEpub2": "EPUB 2",
      "previewConverted": "EPUB 3, imported",
      "previewBackupKept": "EPUB 2, kept as backup",
      "previewOriginalKept": "EPUB 2, left untouched",
      "previewNotImported": "EPUB 2, not imported"
    },
    "audioStrategy": {
      "strategyDefault": "Use default",
      "strategyBackupAndConvert": "Backup & rename",
      "strategyConvertAlongside": "Transcode & rename",
      "strategyReplace": "Transcode in place",
      "strategySkip": "Skip",
      "previewBefore": "Before",
      "previewAfter": "After",
      "previewOriginal": "Original audio",
      "previewConverted": "Transcoded, imported",
      "previewBackupKept": "Original, kept as hidden backup",
      "previewOriginalKept": "Original, left untouched",
      "previewNotTranscoded": "Imported as-is"
    },
    "commonRoles": "Common roles",
    "allRoles": "All roles",
    "moreInfo": "More information"
  },
  "UploadDialog": {
    "metadataBehavior": "Metadata behavior",
    "failedFiles": "{count, number} file(s) failed to upload, process the rest anyway",
    "uploadFormat": "Upload {format}",
    "uploadReplacementFormat": "Replacing existing {format}",
    "audioDescription": "Upload audio files from your device.",
    "audioReplaceDescription": "Upload audio files from your device. Existing tracks will be replaced.",
    "ebookDescription": "",
    "add": "add",
    "replace": "replace",
    "audioHint": "Audio files (mp3, m4a, m4b…)",
    "ebookHint": ".epub",
    "uploadBookTitle": "Upload book",
    "uploadBookDescription": "Upload an EPUB file or audio files to create a new book.",
    "uploadBookHint": "EPUB, M4B, MP3, or other audio files",
    "zoneEbook": "Drop an EPUB here or click to browse",
    "zoneEbookHint": "One EPUB file",
    "zoneAudio": "Drop audio files here or click to browse",
    "zoneAudioHint": "M4B, MP3 or other audio files, or a zip archive",
    "bookUploaded": "Book uploaded",
    "uploadAnother": "Upload another",
    "formatLabel": "Format",
    "formatReplaces": "Replaces current",
    "formatNew": "New"
  },
  "FileDrop": {
    "newBook": "New book",
    "newBookHint": "An EPUB, audio files, or both",
    "newBookInCollection": "Added to this collection",
    "addToBook": "Add to {title}",
    "addToBookHint": "An EPUB or audio file(s).",
    "addToBookHintFolder": "An EPUB or a folder of audio file(s).",
    "unsupportedFiles": "Drop one EPUB or a set of audio files on the book",
    "unsupportedPaths": "Drop one EPUB or one folder of audio files on the book",
    "replaceFailed": "Could not add the dropped file to this book",
    "addConfirm": "Add",
    "replaceConfirm": "Replace"
  },
  "ImportFromServerDialog": {
    "importMode": "Import mode",
    "importModeHardlink": "Hard link to library",
    "metadataBehavior": "Metadata behavior",
    "selected": "Selected",
    "importFormatTitle": "Import {format} from server",
    "replaceFormatTitle": "Replace {format} from server",
    "audioDescription": "Pick a directory of audio files, or a file to use its parent directory.",
    "ebookDescription": "Pick a .epub on the server.",
    "useThisDirectory": "Use this directory",
    "replaceWarning": "Replace will delete the current {format} files in this book's asset folder before importing the new source.",
    "insideAssetDirWarning": "The selected path is inside this book's asset folder. The replace would delete the source before reading it. Pick a path outside the library.",
    "errorPickFile": "Pick a file or directory",
    "errorGeneric": "Failed. Check server logs.",
    "importBooksTitle": "Import a book from server",
    "importBooksDescription": "Pick an ebook, its audio files, or both. Together they become one book.",
    "importFailures": "The book was added, but not every file worked",
    "epub2Title": "Convert to EPUB 3?",
    "epub2Description": "{names} {count, plural, one {is} other {are}} in the older EPUB 2 format. Storyteller can only read EPUB 3. What should happen to your file?",
    "epub2Strategy": {
      "backup-and-convert": "Convert it, and keep the original under a new name",
      "convert-alongside": "Leave it as it is, and save the converted ebook next to it",
      "replace": "Convert it without keeping the original"
    }
  },
  "AlignmentReport": {
    "title": "Alignment report (experimental)",
    "loading": "Loading report…",
    "notAvailable": "No alignment report is available for this book.",
    "untitled": "Untitled",
    "back": "Back",
    "close": "Close",
    "openFullPage": "Open full page",
    "openBook": "Book",
    "createdByJob": "Created {relativeTime}",
    "lastGraded": "Last graded {date}",
    "previous": {
      "title": "Previous report",
      "open": "Open",
      "pruned": "details no longer stored",
      "hide": "Hide the previous report",
      "show": "Show the previous report",
      "older": "Older report",
      "latest": "Back to the latest report",
      "now": "Now {value}"
    },
    "job": {
      "took": "took {duration}"
    },
    "verdict": {
      "excellent": "Excellent alignment",
      "strong": "Strong alignment",
      "good": "Good alignment",
      "fair": "Fair alignment",
      "weak": "Weak alignment",
      "failed": "Alignment failed"
    },
    "judgment": {
      "approved": "Approved",
      "excluded": "Excluded",
      "included": "Included"
    },
    "stats": {
      "sentences": "Sentences aligned",
      "sentencesSub": "{aligned, number} of {total, number}",
      "audio": "Audio placed",
      "audioSub": "{placed} of {total}",
      "confidence": "Confidence"
    },
    "reel": {
      "title": "{count, plural, one {# track} other {# tracks}} · {duration}",
      "titleSpine": "{count, plural, one {# chapter} other {# chapters}} · {sentences, plural, one {# sentence} other {# sentences}}",
      "hint": "Click a track to play from there",
      "hintSpine": "Click a chapter to open it, click its audio to play it",
      "notOnDisk": "audio not available",
      "zoomIn": "Zoom in",
      "zoomOut": "Zoom out",
      "mode": {
        "audio": "Show in audio order",
        "spine": "Show in book order"
      },
      "minimap": "Overview. Drag the window to scroll, drag its edges to zoom."
    },
    "list": {
      "title": "Chapters",
      "selectAll": "Select all",
      "selectNone": "Select none",
      "empty": "This report has no chapters.",
      "sortBySpine": "Sort by position in the book",
      "sentences": "{aligned, number}/{total, number}",
      "sortByMatched": "Sort by sentences matched",
      "interpolated": "+{count, number}"
    },
    "bulk": {
      "selected": "{count, plural, one {# selected} other {# selected}}",
      "playInOrder": "Play in order",
      "clear": "Clear selection"
    },
    "actions": {
      "approve": "Approve",
      "exclude": "Exclude",
      "clearJudgment": "Clear",
      "excludeAudio": "Also exclude its audio",
      "restoreAudio": "Restore its audio",
      "include": "Include",
      "includeHint": "Align it even though a rule would skip it",
      "excludeStretch": "Exclude this stretch of audio",
      "restoreStretch": "Restore this stretch of audio"
    },
    "reason": {
      "not-found": "not found",
      "too-short": "too short",
      "is-nav": "navigation",
      "no-text": "no text",
      "audio-only": "audio only",
      "excluded": "skipped"
    },
    "detail": {
      "empty": "Pick a chapter to see its matches and audio.",
      "spine": "Spine {index, number}",
      "confidence": "Confidence",
      "missing": "{count, plural, =0 {sentences, none missing} one {sentences, # missing} other {sentences, # missing}}",
      "files": "{count, plural, one {audio, # file} other {audio, # files}}",
      "perSentence": "per sentence",
      "firstMatch": "First match",
      "lastMatch": "Last match",
      "noAudioFiles": "No audio was placed in this chapter.",
      "sharedBefore": "also {label}",
      "sharedAfter": "then {label}",
      "sentenceCount": "{count, plural, one {# sentence} other {# sentences}}",
      "prev": "Previous",
      "next": "Next",
      "previousProblem": "Previous problem area",
      "nextProblem": "Next problem area",
      "followAlong": "Scroll along with the narration",
      "loadingText": "Loading chapter text…",
      "textUnavailable": "The chapter text could not be loaded.",
      "imageAlt": "Image with alt text: {alt}",
      "imageNoAlt": "Image without alt text",
      "textHint": "Dimmed text was not matched to the narration. Struck text is not read in it.",
      "textUnmarkedHint": "The matched range could not be located in this text.",
      "interpolated": "{count, plural, one {# sentence} other {# sentences}} interpolated",
      "dropped": "{count, plural, one {# sentence} other {# sentences}} not read",
      "stretches": "{count, plural, one {# stretch} other {# stretches}}",
      "showSource": "Show source",
      "sourceTitle": "Chapter source",
      "sourceDescription": "The chapter and its media overlay as stored in the readaloud.",
      "xhtml": "XHTML",
      "mediaOverlay": "Media overlay",
      "readingSource": "Reading the file…",
      "noOverlay": "This chapter has no media overlay.",
      "overlayUnavailable": "Could not read the media overlay.",
      "copy": "Copy",
      "close": "Close",
      "modePace": "Shade sentences by reading pace",
      "modeDrift": "Mark sentences whose audio does not line up with the text",
      "paceHint": "Shaded sentences are read much slower or faster than this chapter's usual pace.",
      "driftHint": "Marked sentences sound like a neighbouring sentence, or not like their own text.",
      "driftUnavailable": "No emissions or transcriptions are on disk for this book, so there is nothing to compare against.",
      "hoverTiming": "{start} to {end} · {duration} s · {cps} chars/s",
      "hoverHoles": "Plus {seconds} s of audio-only entries",
      "hoverSlow": "Much slower than this chapter's usual {median} chars/s",
      "hoverFast": "Much faster than this chapter's usual {median} chars/s",
      "hoverHeard": "Heard ({percent}% match)",
      "hoverNothingHeard": "Nothing was heard in this clip.",
      "hoverSoundsLikeNext": "Its audio sounds like the next sentence, so the highlight runs a sentence behind here.",
      "hoverSoundsLikePrevious": "Its audio sounds like the previous sentence, so the highlight runs a sentence ahead here.",
      "hoverStartsLate": "Starts late. The previous sentence's audio contains its opening.",
      "hoverStartsEarly": "Starts early. Its audio opens with the end of the previous sentence.",
      "hoverRunsOn": "Its audio runs into the next sentence.",
      "hoverMismatch": "Its audio does not sound like this text."
    },
    "marks": {
      "sentences": "Sentences aligned",
      "audio": "Audio placed",
      "skipped": "Skipped",
      "toCheck": "To check",
      "pending": "Pending next alignment"
    },
    "loose": {
      "title": "Audio not placed",
      "count": "{count, plural, one {# stretch} other {# stretches}} · {duration}",
      "between": "{before} → {after}",
      "beforeFirst": "before {label}",
      "afterLast": "after {label}",
      "fromExcluded": "in {label}, excluded",
      "unavailable": "audio not available",
      "showShort": "{count, plural, one {# gap} other {# gaps}} under {seconds, number} s hidden · show",
      "hideShort": "Hide {count, plural, one {# gap} other {# gaps}} under {seconds, number} s",
      "onlyShort": "Only gaps under {seconds, number} s remain.",
      "sort": "Sort stretches",
      "sortByLength": "Longest first",
      "sortByPosition": "Position in the book",
      "sortByTrack": "Track name"
    },
    "rule": {
      "skipped": "Skipped by a rule",
      "skippedPending": "Included, aligned on the next run",
      "excludedPending": "Excluded, skipped on the next run",
      "restoredPending": "Restored, aligned on the next run",
      "signal": "{source}: {value}",
      "noText": "no text"
    },
    "source": {
      "linear": "not in reading order",
      "nav": "navigation document",
      "media-type": "not a text document",
      "landmark": "landmark",
      "content-type": "epub type",
      "guide": "guide",
      "title": "title",
      "filename": "file name",
      "no-text": "text"
    },
    "pending": {
      "badge": "Pending",
      "hint": "Takes effect on the next alignment",
      "summary": "{count, plural, one {# change waits} other {# changes wait}} for the next alignment",
      "realign": "Realign now"
    },
    "audio": {
      "none": "Audio for this report is not available"
    },
    "legend": {
      "sentences": "Sentences matched",
      "andUp": "{min, number}% and up",
      "between": "{min, number} to {max, number}%",
      "under": "under {max, number}%",
      "fills": "Fills",
      "solid": "matched",
      "soft": "filled in from neighbours",
      "striped": "not read",
      "dimmed": "skipped",
      "gap": "no text",
      "track": "Thin strip: the audio track, coloured by how much of it was placed",
      "help": "How to read the reel",
      "explain": {
        "chapters": "Each chapter block is coloured by the share of its sentences that were matched to the narration. Approved chapters count as fully matched, included chapters are shown as good, excluded chapters are dimmed.",
        "fills": "A solid fill is sentences matched to the narration. A lighter fill is sentences whose timing was filled in from their neighbours. Stripes mark sentences that were not read. A dashed outline marks audio with no text. Dimmed blocks are skipped chapters.",
        "track": "The thin strip above each block is the audio track. It is coloured by how much of the track was placed in the book.",
        "trackGood": "{min, number}% or more placed",
        "trackModerate": "partly placed",
        "trackPoor": "nothing placed",
        "trackMuted": "excluded or empty"
      }
    }
  },
  "Player": {
    "label": "Audio player",
    "play": "Play",
    "pause": "Pause",
    "back10": "Back 10 seconds",
    "forward10": "Forward 10 seconds",
    "wholeFile": "Whole file",
    "speed": "Playback speed",
    "close": "Close player"
  },
  "Processing": {
    "menuTitle": "Processing",
    "startProcessing": "Start processing",
    "continue": "Continue",
    "resync": "Re-sync (keep all files)",
    "fromSync": "From sync step (keep the track analysis)",
    "fromTranscription": "From the analysis step (keep audio)",
    "fullRestart": "Full restart (delete all cache)",
    "reprocess": "Reprocess",
    "deleteCache": "Delete cache files",
    "dialogTitle": "Process “{title}”",
    "dialogTitleReprocess": "Reprocess “{title}”",
    "dialogDescription": "These settings apply to this run only, unless you save them as defaults.",
    "language": "Language",
    "autoLanguage": "Auto (detect from book)",
    "start": "Start processing",
    "starting": "Starting…",
    "saveAsDefaults": "Start and save as defaults",
    "moreStartOptions": "More start options",
    "toastStarted": "Started processing",
    "toastSavedAndStarted": "Saved as defaults and started processing",
    "toastFailed": "Failed to start processing",
    "estimatedTime": "Estimated time: {duration}",
    "noEstimateHistory": "Not enough history to estimate",
    "stage": {
      "TRANSCRIBE_CHAPTERS": "Analyzing tracks",
      "SYNC_CHAPTERS": "Aligning chapters"
    },
    "viewReport": "View alignment report",
    "jobErrors": {
      "invalidLanguage": "This book's language isn't a valid language code (like en, pt-BR, or zh-Hans).",
      "setLanguage": "Set language"
    }
  },
  "Reader": {
    "toolbar": {
      "tableOfContents": "Table of contents",
      "noTableOfContents": "No table of contents available",
      "sleepTimer": "Sleep timer",
      "sleepTimerOff": "Off",
      "readerSettings": "Reader settings",
      "backToBook": "Back to book",
      "readAlongOn": "Read along: on",
      "readAlongOff": "Read along: off",
      "play": "Play",
      "pause": "Pause",
      "buffering": "Buffering",
      "previousPage": "Previous page",
      "nextPage": "Next page",
      "previousFragment": "Previous fragment",
      "nextFragment": "Next fragment",
      "skipBackward": "Skip backward 15 seconds",
      "skipForward": "Skip forward 15 seconds",
      "previousChapter": "Skip to previous chapter",
      "nextChapter": "Skip to next chapter"
    },
    "readerSettings": {
      "title": "Reader settings",
      "applyToAllBooks": "Apply to all books",
      "applyToAllBooksHint": "Every book will use the settings of this book",
      "setForThisBookOnly": "Set for this book only",
      "followAllBooks": "Follow the settings for all books",
      "theme": {
        "title": "Color Theme",
        "schemeLight": "Light",
        "schemeDark": "Dark",
        "light": "Light",
        "paper": "Paper",
        "sepia": "Sepia",
        "dark": "Dark",
        "catppuccin": "Catppuccin",
        "cover-light": "Dynamic Light",
        "cover-dark": "Dynamic Dark"
      },
      "text": {
        "title": "Text",
        "font": "Font",
        "publisher": "Publisher's font",
        "serif": "Serif",
        "sans-serif": "Sans-serif",
        "monospace": "Monospace",
        "Literata": "Literata",
        "OpenDyslexic": "OpenDyslexic",
        "fontCustom": "Custom",
        "fontCustomNamed": "Custom ({name})",
        "fontNamePlaceholder": "Font name",
        "fontUrlPlaceholder": "Stylesheet URL",
        "fontUrlHint": "A stylesheet that defines the font, such as a Google Fonts link",
        "fontSize": "Size",
        "fontWeight": "Weight",
        "letterSpacing": "Letter spacing",
        "default": "Default",
        "tight": "Tight",
        "balanced": "Balanced",
        "loose": "Loose",
        "alignment": "Alignment",
        "alignmentLeft": "Left",
        "alignmentJustified": "Justified",
        "hyphens": "Hyphenate words",
        "lineHeight": "Line height",
        "paragraphSpacing": "Paragraph spacing",
        "lineLength": "Line length",
        "lineLengthCharacters": "{count, number} characters"
      },
      "layout": {
        "title": "Layout",
        "paginated": "Paginated",
        "scrolling": "Scrolling",
        "columns": "Columns",
        "columnsAuto": "Auto",
        "columnsOne": "1",
        "columnsTwo": "2",
        "footerWidth": "Footer width",
        "footerWidthWide": "Wide",
        "footerWidthNarrow": "Narrow",
        "footerWidthFitToText": "Fit to text"
      },
      "highlights": {
        "title": "Readaloud",
        "style": "Style",
        "styleHighlight": "Background",
        "styleHighlightUnderline": "Background + underline",
        "styleUnderline": "Underline",
        "styleTextColor": "Text color",
        "cover": "Dynamic",
        "custom": "Custom",
        "customUse": "Use",
        "customUsePlaceholder": "Any CSS color",
        "dim": "Dim the rest while playing",
        "dimHint": "Fades everything except the sentence being read.",
        "syncOffset": "Sync offset"
      },
      "behavior": {
        "title": "Behavior",
        "skipAudioWhenTurningPages": "Skip audio when turning pages",
        "openFloating": "Open a floating miniplayer when switching tabs",
        "openFloatingHint": "Chromium based browsers only. The floating window lets you control playback and turn pages while Storyteller is in the background.",
        "scrolling": "Scrolling",
        "scrollingSmooth": "Smooth",
        "scrollingInstant": "Instant",
        "scrollEngine": "Scroll engine",
        "scrollEngineCustom": "Custom",
        "scrollEngineNative": "Native",
        "scrollEngineCustomHint": "Usually smoother and lets you set the speed",
        "scrollEngineNativeHint": "Try this if scrolling misbehaves",
        "scrollSpeed": "Scroll speed"
      }
    },
    "progress": {
      "pageOfTotal": "Page {page} of {total}",
      "page": "Page {page}",
      "trackOfTotal": "Track {index} of {total}",
      "timeLeft": "{time} left",
      "showChapterProgress": "Show chapter progress",
      "showBookProgress": "Show book progress",
      "playbackPosition": "Playback position"
    },
    "error": {
      "book_not_found": "Book not found",
      "resource_not_found": "Part of this book is missing",
      "service_unavailable": "The server is not reachable",
      "internal_error": "The book could not be opened",
      "tryAgain": "Try again",
      "goBack": "Go back"
    },
    "miniPlayer": {
      "open": "Open the player",
      "collapse": "Collapse",
      "collapseAria": "Collapse the player",
      "backToBook": "Back to the book",
      "stopListening": "Stop listening",
      "positionInTrack": "Position in this track",
      "backToApp": "Back to the app",
      "playbackError": "Playback error",
      "previousChapter": "Previous chapter",
      "nextChapter": "Next chapter",
      "back15": "Back 15 seconds",
      "forward15": "Forward 15 seconds"
    },
    "playbackSpeed": {
      "title": "Playback speed",
      "slower": "Slower",
      "faster": "Faster"
    },
    "volume": {
      "title": "Volume"
    },
    "fullscreen": {
      "title": "Enable fullscreen",
      "exitFullscreen": "Exit fullscreen"
    }
  },
  "Sharing": {
    "download": "Download",
    "formats": {
      "ebook": "Ebook",
      "audiobook": "Audiobook",
      "readaloud": "Readaloud",
      "all": "All formats"
    },
    "summary": "{count, plural, one {# book} other {# books}} · {size}",
    "share": "Share",
    "sendToKindle": "Send to Kindle",
    "shareFile": "Share file",
    "shareFailed": "Couldn't share this file",
    "copyLink": "Copy link",
    "linkCopied": "Link copied",
    "moreActions": "More actions",
    "kindle": {
      "sending": "Sending to Kindle…",
      "sent": "{count, plural, one {Sent to your Kindle} other {Sent # books to your Kindle}}",
      "skipped": "{count, plural, one {# book has no ebook and was left out} other {# books have no ebook and were left out}}",
      "failed": "Couldn't send to Kindle",
      "smtpNotConfigured": "Email isn't set up on this server",
      "smtpNotConfiguredHint": "Ask an admin to set up email in the server settings.",
      "openEmailSettings": "Email settings",
      "refusal": {
        "no-ebook": "There's no ebook to send",
        "too-many": "Kindle takes up to {max} books at a time",
        "too-large": "Kindle takes up to {max} at a time"
      },
      "addressTitle": "Your Kindle address",
      "addressDescription": "Amazon shows it under Manage your content and devices, then Preferences, then Personal document settings.",
      "nameLabel": "Name",
      "namePlaceholder": "Paperwhite",
      "addressLabel": "Kindle email address",
      "approveSender": "Add this address to the approved senders on that same Amazon page, or your Kindle won't get the books.",
      "saveAndSend": "Save and send",
      "saveFailed": "Couldn't save your Kindle address",
      "pickTitle": "Send to Kindle",
      "pickDescription": "Choose which Kindle address to send to.",
      "defaultBadge": "Default",
      "send": "Send",
      "shiftHint": "hold shift to send to default"
    }
  }
};

export = messages;
