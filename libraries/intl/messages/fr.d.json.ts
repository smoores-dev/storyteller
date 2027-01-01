// This file is auto-generated, do not edit directly.
// Run `yarn w intl gen:messages` to update.

declare const messages: {
  "Announcements": {
    "dismiss": "J’ai compris",
    "v3-released": {
      "title": "Storyteller v3 est enfin là !",
      "p1": "Un immense merci pour votre patience, pour tous vos rapports de bugs, et pour nous avoir accompagnés dans cette aventure de la bêta v3 !",
      "lastBeta": "Cette version, <code>{version}</code>, est la dernière bêta. Pour continuer à recevoir des mises à jour, remplacez le tag de l’image dans votre fichier compose par l’un de ceux-ci :",
      "latest": "<code>latest</code> pour des mises à jour (relativement) stables deux fois par mois.",
      "nightly": "<code>nightly</code> pour profiter tout de suite de toutes les nouveautés de Storyteller ! (Mais il peut arriver que quelque chose casse un peu.)",
      "gpu": "Vous utilisez un GPU ? Les tags ont un peu changé. Utilisez <code>latest-cuda-12</code>, <code>latest-cuda-13</code> ou <code>latest-vulkan</code>, ou la même chose avec nightly, par exemple <code>nightly-cuda-12</code>.",
      "readPost": "Lire notre article d’annonce !"
    },
    "whisper-aligner-removed": {
      "title": "L’aligneur Whisper a été supprimé",
      "p1": "Nous avons supprimé l’ancien aligneur Whisper. Utilisez désormais le nouvel aligneur CTC, et profitez-en !",
      "p2": "Si vous utilisiez l’un des services tiers de transcription en ligne, nous travaillons déjà sur une option en ligne pour l’aligneur CTC. Elle arrivera très bientôt."
    },
    "usernames-renamed": {
      "title": "Certains noms d’utilisateur ont été modifiés",
      "p1": "Les noms d’utilisateur doivent désormais être uniques et ne peuvent pas correspondre à l’adresse e-mail d’une autre personne. Les personnes ci-dessous avaient un nom en conflit : nous leur en avons attribué un nouveau contenant « -renamed- ». Elles peuvent toujours se connecter avec leur adresse e-mail et devront choisir un nouveau nom d’utilisateur. Veuillez nous excuser pour la gêne occasionnée !",
      "user": "Utilisateur",
      "oldUsername": "Ancien nom d’utilisateur",
      "newUsername": "Nouveau nom d’utilisateur",
      "manageUsers": "Gérer les utilisateurs"
    },
    "username-renamed": {
      "title": "Votre nom d’utilisateur a été modifié",
      "p1": "Votre nom d’utilisateur était identique à celui d’un compte plus ancien, nous avons donc dû le modifier. Veuillez nous excuser pour la gêne occasionnée !",
      "renamedTo": "Votre nom d’utilisateur <code>{oldUsername}</code> est maintenant <code>{newUsername}</code>. Vous pouvez continuer à vous connecter avec votre adresse e-mail.",
      "changeUsername": "Changer de nom d’utilisateur"
    },
    "secret-key-changed": {
      "title": "Votre clé secrète a changé",
      "p1": "Sans l’ancienne clé, Storyteller ne peut plus lire ces mots de passe et ces jetons. Veuillez les saisir à nouveau :",
      "authProviders": "Secret client de {provider}",
      "ctcServerApiKey": "Clé d’API du serveur d’alignement",
      "hardcoverApiToken": "Jeton Hardcover",
      "smtpPassword": "Mot de passe SMTP",
      "putBack": "Avez-vous supprimé ou modifié <code>STORYTELLER_SECRET_KEY</code> ou <code>STORYTELLER_SECRET_KEY_FILE</code> ? Remettez l’ancienne clé et redémarrez Storyteller, et vous n’aurez rien à saisir. Dans tous les cas, vos livres et vos comptes sont intacts."
    }
  },
  "Layout": {
    "description": "Un outil simple pour synchroniser livres audio et ebooks",
    "title": "Storyteller"
  },
  "LoginPage": {
    "welcomeBack": "Bon retour !",
    "title": "Connexion",
    "username": "Nom d’utilisateur",
    "usernameOrEmail": "Nom d’utilisateur ou e-mail",
    "password": "Mot de passe",
    "login": "Se connecter",
    "continueWith": "Ou continuer avec",
    "loginToYourStorytellerAccount": "Connectez-vous à votre compte Storyteller",
    "somethingWentWrongPleaseTryAgain": "Une erreur est survenue. Veuillez réessayer.",
    "invalidUsernameOrPassword": "Nom d’utilisateur ou mot de passe incorrect",
    "loggingIn": "Connexion en cours...",
    "forgotPassword": "Mot de passe oublié ?",
    "passwordResetSuccess": "Votre mot de passe a été réinitialisé. Connectez-vous avec le nouveau.",
    "passwordResetInvalid": "Ce lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau."
  },
  "ForgotPasswordPage": {
    "title": "Mot de passe oublié",
    "resetYourPassword": "Réinitialiser votre mot de passe",
    "enterYourUsernameOrEmail": "Saisissez votre nom d’utilisateur ou votre e-mail et nous vous enverrons un lien de réinitialisation",
    "usernameOrEmail": "Nom d’utilisateur ou e-mail",
    "sendResetLink": "Envoyer le lien",
    "sending": "Envoi en cours...",
    "checkYourEmail": "Consultez votre messagerie",
    "resetLinkSent": "Si un compte correspond, un lien de réinitialisation a été envoyé à son adresse e-mail.",
    "backToLogin": "Retour à la connexion"
  },
  "AuthDeniedPage": {
    "title": "Accès refusé",
    "description": "Votre compte n’est pas autorisé à utiliser ce serveur.",
    "backToLogin": "Retour à la connexion"
  },
  "ResetPasswordPage": {
    "title": "Réinitialiser le mot de passe",
    "chooseANewPassword": "Choisissez un nouveau mot de passe",
    "enterANewPassword": "Saisissez un nouveau mot de passe pour votre compte",
    "newPassword": "Nouveau mot de passe",
    "confirmNewPassword": "Confirmer le nouveau mot de passe",
    "setNewPassword": "Définir le nouveau mot de passe",
    "saving": "Enregistrement...",
    "backToLogin": "Retour à la connexion"
  },
  "AcceptInvitePage": {
    "title": "Accepter l’invitation",
    "youAreInvited": "Vous avez reçu une invitation !",
    "setUpYourAccount": "Configurez votre compte pour commencer",
    "email": "E-mail",
    "fullName": "Nom complet",
    "username": "Nom d’utilisateur",
    "password": "Mot de passe",
    "createAccount": "Créer le compte",
    "creatingAccount": "Création du compte...",
    "signUpWithPassword": "S’inscrire avec un mot de passe",
    "continueWith": "Ou continuer avec",
    "usernameTaken": "Ce nom d’utilisateur est déjà pris"
  },
  "DevicePage": {
    "title": "Autoriser la connexion d’un appareil",
    "approveDeviceSignIn": "Autoriser la connexion d’un appareil",
    "enterTheCodeShownOnYourDevice": "Saisissez le code affiché sur votre appareil pour autoriser la connexion.",
    "code": "Code",
    "findRequest": "Rechercher la demande",
    "noMatchingRequest": "Aucune demande d’association ne correspond à ce code. Vérifiez le code sur votre appareil et réessayez.",
    "expired": "Cette demande d’association a expiré. Recommencez depuis votre application.",
    "approved": "Cet appareil est autorisé. Retournez dans l’application pour terminer l’association.",
    "denied": "Cette demande d’association a été refusée. Recommencez depuis votre application si nécessaire.",
    "consumed": "Cette demande d’association a déjà été utilisée.",
    "pending": "Autorisez cette demande pour permettre à l’application de se connecter à votre compte.",
    "pollingInterval": "Votre appareil vérifie l’état de la demande toutes les {seconds} secondes environ.",
    "approve": "Autoriser",
    "deny": "Refuser"
  },
  "DeviceStartPage": {
    "title": "Associer un appareil",
    "pairADevice": "Associer un appareil",
    "scanThisQrCode": "Scannez ce QR code avec votre appareil.",
    "qrCodeLabel": "QR code d’association de l’appareil",
    "openQrCode": "Ouvrir le QR code",
    "manualEntry": "Si le scan ne fonctionne pas, ouvrez {url} sur un autre appareil ou navigateur et saisissez le code ci-dessus.",
    "expiresIn": "Ce code expire dans {minutes} minutes. Actualisez la page pour en obtenir un nouveau.",
    "backToProfile": "Retour à votre profil"
  },
  "InitPage": {
    "title": "Configuration initiale",
    "welcomeToStoryteller": "Bienvenue dans Storyteller !",
    "createYourAdminAccount": "Créez votre compte administrateur pour commencer",
    "email": "E-mail",
    "fullName": "Nom complet",
    "username": "Nom d’utilisateur",
    "password": "Mot de passe",
    "createAdminUser": "Créer l’administrateur",
    "creatingAdminUser": "Création de l’administrateur...",
    "somethingWentWrongPleaseTryAgain": "Une erreur est survenue. Veuillez réessayer."
  },
  "HomePage": {
    "title": "Accueil",
    "hero": {
      "eyebrow": "Là où vous en étiez",
      "by": "par {authors}",
      "narratedBy": "lu par {narrators}",
      "readAlong": "Lire et écouter",
      "read": "Lire",
      "listen": "Écouter",
      "viewDetails": "Voir les détails",
      "percent": "{percent, number} %",
      "timeLeft": "il reste environ {time}"
    },
    "stats": {
      "inProgress": "En cours",
      "finishedThisYear": "Terminés cette année",
      "inLibrary": "Dans la bibliothèque",
      "tags": "Étiquettes",
      "authors": "{count, plural, one {# auteur} other {# auteurs}}"
    },
    "shelf": {
      "seeAll": "Tout voir"
    },
    "actions": {
      "scrollLeft": "Défiler vers la gauche",
      "scrollRight": "Défiler vers la droite"
    },
    "sections": {
      "empty": "Aucune section configurée pour l’instant.",
      "customize": "Personnaliser",
      "title": "Personnaliser la page d’accueil",
      "description": "Ajoutez, supprimez et réorganisez les sections affichées sur votre page d’accueil.",
      "createNewShelf": "Créer une étagère",
      "hidden": "Sections masquées ({count, number})",
      "show": "Afficher",
      "save": "Enregistrer les modifications",
      "hideFromHome": "Masquer de l’accueil",
      "deletePermanently": "Supprimer définitivement l’étagère",
      "deletePermanentlyDescription": "Cette étagère sera définitivement supprimée. Tous les livres resteront dans votre bibliothèque.",
      "customShelf": "Étagère personnalisée",
      "sectionMenu": "Options de la section",
      "hideSection": "Masquer cette section",
      "editShelf": "Modifier l’étagère",
      "deleteShelf": "Supprimer l’étagère"
    },
    "getStarted": {
      "title": "Premiers pas",
      "description": "Ajoutez des livres à votre bibliothèque et organisez-les en étagères.",
      "uploadBook": "Téléverser un livre",
      "importBook": "Importer un livre",
      "createShelf": "Créer une étagère",
      "importSettings": "Configurer les règles d’import",
      "dismiss": "Masquer",
      "farewell": {
        "title": "Bonne chance !",
        "body": "Vous pouvez rétablir cette section en cliquant sur l’icône de personnalisation en haut à droite de cette page."
      }
    },
    "addSection": {
      "label": "Ajouter une section ou une étagère"
    },
    "kinds": {
      "hero": {
        "name": "Là où vous en étiez",
        "description": "Met en avant le livre que vous lisiez en dernier"
      },
      "stats": {
        "name": "Statistiques",
        "description": "Affiche un résumé de votre bibliothèque"
      },
      "currentlyReading": {
        "name": "En cours de lecture",
        "description": "Affiche les livres en cours de lecture"
      },
      "nextUpInSeries": {
        "name": "À suivre dans vos séries",
        "description": "Affiche les prochains livres non lus des séries commencées"
      },
      "recentlyAdded": {
        "name": "Ajouts récents",
        "description": "Affiche les livres ajoutés récemment"
      },
      "custom": {
        "name": "Étagère personnalisée",
        "description": "Étagère personnalisée"
      },
      "getStarted": {
        "name": "Premiers pas",
        "description": "Raccourcis pour ajouter des livres et des étagères"
      },
      "addSection": {
        "name": "Ajouter une section",
        "description": "Un bouton pour ajouter une section ou une étagère"
      }
    }
  },
  "CollectionsPage": {
    "title": "Collections"
  },
  "Opds": {
    "catalog": "Catalogue Storyteller",
    "allBooks": "Tous les livres",
    "searchResults": "Résultats de recherche pour {query}",
    "searchName": "Recherche Storyteller",
    "searchDescription": "Rechercher dans votre bibliothèque Storyteller.",
    "sortBy": "Trier par",
    "order": "Ordre",
    "asc": "Croissant",
    "desc": "Décroissant",
    "format": "Format",
    "allFormats": "Tous les formats",
    "formats": {
      "readaloud": "Livre audio-texte",
      "ebook": "Ebook",
      "audiobook": "Livre audio"
    }
  },
  "NotFoundPage": {
    "title": "Page introuvable",
    "description": "La page que vous cherchez est introuvable. Elle a peut-être été déplacée ou n’existe plus.",
    "goBack": "Retour",
    "home": "Accueil"
  },
  "ForbiddenPage": {
    "title": "Accès interdit",
    "description": "Halte ! Vous avez enfreint la loi. Vous n’êtes pas autorisé à accéder à cette page. Si vous pensez qu’il s’agit d’une erreur, contactez votre administrateur.",
    "goBack": "Rebrousser chemin, la tête basse",
    "home": "Accueil"
  },
  "BooksPage": {
    "title": "Livres",
    "addBook": "Ajouter un livre",
    "uploadBook": "Téléverser un livre",
    "importBook": "Importer un livre depuis le serveur",
    "seachBooksPlaceholder": "Rechercher...",
    "filters": {
      "filters": "Filtres",
      "search": "Recherche",
      "media": "Média",
      "allMediaTypes": "Tous les types de média",
      "collection": "Collection",
      "allCollections": "Toutes les collections",
      "series": "Série",
      "allSeries": "Toutes les séries",
      "status": "Statut",
      "allStatuses": "Tous les statuts",
      "clearAllFilters": "Effacer tous les filtres",
      "advanced": "Filtre avancé",
      "closeAdvanced": "Masquer le filtre avancé",
      "advancedSummary": "Filtre avancé ({count, number})",
      "saveAsShelf": "Enregistrer comme étagère"
    },
    "sortBy": {
      "createdAt": "Date d’ajout",
      "updatedAt": "Date de mise à jour",
      "title": "Titre",
      "publicationDate": "Date de publication",
      "releaseDate": "Date de sortie",
      "searchHint": "Rechercher une option de tri...",
      "tooltip": "Trier par",
      "reset": "Réinitialiser le tri"
    },
    "toggleSort": {
      "tooltip": "Inverser le sens du tri"
    },
    "displayOptions": {
      "moreFields": "Plus de champs",
      "layout": "Disposition",
      "view": "Affichage",
      "auto": "Auto",
      "searchHint": "Rechercher une option d’affichage...",
      "hint": "Afficher sur l’élément",
      "tooltip": "Options d’affichage",
      "grid": "Grille",
      "list": "Liste",
      "cards": "Cartes",
      "coversOnly": "Couvertures uniquement",
      "cardSize": {
        "title": "Taille des cartes",
        "extraSmall": "Très petite",
        "small": "Petite",
        "medium": "Moyenne",
        "large": "Grande",
        "extraLarge": "Très grande"
      },
      "coverFit": {
        "title": "Ajustement de la couverture"
      },
      "coverType": {
        "title": "Type de couverture",
        "doubleCover": "Double couverture",
        "ebookCover": "Couverture de l’ebook",
        "audiobookCover": "Couverture du livre audio"
      },
      "cardSpacing": {
        "title": "Espacement des cartes",
        "compact": "Compact",
        "cozy": "Confortable",
        "spacious": "Aéré"
      },
      "rows": "Lignes",
      "table": "Tableau",
      "thumbnails": "Miniatures",
      "appearance": "Apparence",
      "intensity": "Couleurs",
      "badges": "Badges",
      "card": "Carte",
      "row": "Ligne",
      "readaloudIcon": "Icône de livre audio-texte",
      "processingIcon": "Icône de traitement",
      "missingFiles": "Fichiers manquants"
    },
    "count": {
      "summary": "{shown, number} sur {total, number}",
      "allLoaded": "{total, plural, one {# livre} other {# livres}}",
      "loaded": "{shown, plural, one {# chargé} other {# chargés}}",
      "loadRemaining": "Charger le reste ({count, number})",
      "loadingAll": "Chargement de tous les livres…",
      "alwaysLoadAll": "Toujours charger tous les livres",
      "alwaysLoadAllHint": "Charge tous les résultats d’un coup. Plus lent sur les grandes bibliothèques."
    }
  },
  "BookList": {
    "emptyState": "Aucun livre trouvé",
    "emptyStateSub": "Essayez de modifier votre recherche ou vos filtres",
    "columnMenu": {
      "autofit": "Ajuster au contenu",
      "resetWidth": "Réinitialiser la largeur",
      "moveLeft": "Déplacer à gauche",
      "moveRight": "Déplacer à droite",
      "hide": "Masquer la colonne"
    }
  },
  "LibraryPage": {
    "filter": "Filtrer…",
    "Identifier": {
      "plain": "Identifiant",
      "by": "Par identifiant",
      "none": "(aucun identifiant)"
    },
    "emptyStateSub": "Sélectionnez un élément dans la barre latérale pour voir ses livres",
    "allItems": "Tout",
    "Shelves": {
      "plain": "Étagères",
      "by": "Par étagère",
      "none": "(aucune étagère)"
    },
    "Series": {
      "plain": "Séries",
      "by": "Par série",
      "none": "(aucune série)"
    },
    "Authors": {
      "plain": "Auteurs",
      "by": "Par auteur",
      "none": "(aucun auteur)"
    },
    "Narrators": {
      "plain": "Narrateurs",
      "by": "Par narrateur",
      "none": "(aucun narrateur)"
    },
    "Translators": {
      "plain": "Traducteurs",
      "by": "Par traducteur",
      "none": "(aucun traducteur)"
    },
    "Tags": {
      "plain": "Étiquettes",
      "by": "Par étiquette",
      "none": "(aucune étiquette)"
    },
    "Collections": {
      "plain": "Collections",
      "by": "Par collection",
      "none": "(aucune collection)"
    },
    "PublicationYear": {
      "plain": "Année",
      "by": "Par année",
      "none": "(aucune année)"
    },
    "Rating": {
      "plain": "Note",
      "by": "Par note",
      "none": "(sans note)"
    },
    "Status": {
      "plain": "Statut",
      "by": "Par statut",
      "none": "(aucun statut)"
    },
    "Formats": {
      "plain": "Format",
      "by": "Par format"
    },
    "BookReports": {
      "title": "Rapports d’alignement",
      "by": "Par qualité",
      "none": "(non évalué)",
      "emptyState": "Aucun livre évalué pour l’instant, essayez d’en aligner quelques-uns",
      "all": "Tous les livres évalués"
    },
    "search": "Rechercher...",
    "pinAsShelf": "Épingler comme étagère",
    "sortByCount": "Trier par nombre",
    "sortByName": "Trier par nom"
  },
  "FacetOverview": {
    "noResults": "Aucun élément ne correspond à votre recherche",
    "empty": "Aucun élément trouvé"
  },
  "EntityActions": {
    "createShelf": "Créer une étagère",
    "mergeInto": "Fusionner dans...",
    "createShelfWith": "Créer une étagère avec la sélection",
    "deleteTitle": "Supprimer {count, number} {entity} ?",
    "deleteDescription": "Les livres concernés resteront dans votre bibliothèque. Cette action est irréversible.",
    "mergeTitle": "Fusionner {count, number} éléments dans « {target} » ?",
    "mergeSuccess": "Livres fusionnés",
    "mergeFailed": "Échec de la fusion des livres",
    "mergeDescription": "Tous les livres des autres éléments sélectionnés seront réattribués à la cible. Les autres éléments seront supprimés.",
    "shiftSkipHint": "maintenez Maj pour passer cette étape la prochaine fois",
    "editTag": "Modifier l’étiquette",
    "editTagDescription": "Modifiez le nom, l’icône et la couleur de l’étiquette.",
    "tagName": "Nom de l’étiquette",
    "iconAndColor": "Icône et couleur",
    "createCollection": "Créer une collection",
    "createTag": "Créer une étiquette",
    "createSeries": "Créer une série",
    "editCreator": "Modifier le contributeur",
    "editCreatorDescription": "Modifiez le nom et le nom de tri du contributeur.",
    "creatorName": "Nom du contributeur",
    "sortAs": "Trier sous (nom de classement)",
    "sortAsPlaceholder": "p. ex. Martin, G. R. R.",
    "nameRequired": "Le nom est obligatoire",
    "editStatus": "Modifier le libellé du statut",
    "editStatusDescription": "Modifiez le nom affiché de ce statut. L’identifiant interne reste le même.",
    "statusLabel": "Libellé affiché",
    "statusKind": "Nom interne",
    "createStatus": "Créer un statut",
    "createStatusDescription": "Ajoutez un nouveau statut attribuable aux livres.",
    "statusName": "Nom du statut",
    "statusNameHint": "Il s’agit de l’identifiant interne permanent. Il ne pourra plus être modifié.",
    "deleteStatusConfirm": "Les livres ayant ce statut n’en auront plus.",
    "coreStatus": "Intégré",
    "entityTypes": {
      "tag": "{count, plural, one {étiquette} other {étiquettes}}",
      "creator": "{count, plural, one {contributeur} other {contributeurs}}",
      "series": "{count, plural, one {série} other {séries}}",
      "collection": "{count, plural, one {collection} other {collections}}",
      "status": "{count, plural, one {statut} other {statuts}}",
      "shelf": "{count, plural, one {étagère} other {étagères}}",
      "identifier": "{count, plural, one {identifiant} other {identifiants}}"
    },
    "editIdentifier": "Modifier l’identifiant",
    "editIdentifierDescription": "Modifiez le nom et le modèle de lien de l’identifiant.",
    "identifierName": "Nom de l’identifiant",
    "identifierUrlTemplate": "Modèle de lien",
    "identifierUrlTemplateHint": "Sert à relier les identifiants à un site web. '{value}' est remplacé par la valeur de l’identifiant.",
    "hiddenFromSidebar": "Masqué de la barre latérale",
    "showInSidebar": "Afficher dans la barre latérale",
    "hideFromSidebar": "Masquer de la barre latérale",
    "sidebarVisibilityFailed": "Impossible de modifier la visibilité dans la barre latérale"
  },
  "SelectionToolbar": {
    "selectAll": "Tout sélectionner",
    "selectVisible": "Sélectionner les éléments visibles",
    "selectNone": "Ne rien sélectionner",
    "invertSelection": "Inverser la sélection",
    "selectedBooks": "{count, plural, one {# livre <sel>sélectionné</sel>} other {# livres <sel>sélectionnés</sel>}}",
    "actions": "Actions",
    "addToCollection": "Ajouter à une collection",
    "addToSeries": "Ajouter à une série",
    "deleteTitle": "Supprimer {count, plural, one {# livre} other {# livres}} ?",
    "deleteDescription": "Cette action est irréversible.",
    "cancelSelection": "Arrêter la sélection"
  },
  "BookActions": {
    "bulkCoverColors": {
      "title": "Définir les couleurs de couverture",
      "description": "Attribuer la même paire de couleurs de couverture {count, plural, one {au livre sélectionné} other {aux # livres sélectionnés}}.",
      "copyFrom": "Copier les couleurs depuis",
      "fromSelection": "Couleurs déjà présentes dans la sélection",
      "apply": "Appliquer à tous",
      "resetAll": "Tout réinitialiser par défaut",
      "applied": "Couleurs de couverture définies pour {count, plural, one {# livre} other {# livres}}",
      "failed": "Impossible de définir les couleurs de couverture"
    },
    "openFullPage": "Ouvrir en pleine page",
    "search": "Rechercher...",
    "addToCollection": "Ajouter à une collection",
    "editCollections": "Modifier les collections",
    "newCollection": "Nouvelle collection...",
    "removeFromCollection": "Retirer de la collection",
    "addToSeries": "Ajouter à une série",
    "editSeries": "Modifier les séries",
    "newSeries": "Nouvelle série...",
    "removeFromSeries": "Retirer de la série",
    "addTag": "Ajouter une étiquette",
    "editTags": "Modifier les étiquettes",
    "newTag": "Nouvelle étiquette...",
    "removeTag": "Retirer l’étiquette",
    "editAuthors": "Modifier les auteurs",
    "newAuthor": "Ajouter l’auteur {input}",
    "editNarrators": "Modifier les narrateurs",
    "newNarrator": "Ajouter le narrateur {input}",
    "editTranslators": "Modifier les traducteurs",
    "newTranslator": "Ajouter le traducteur {input}",
    "setStatus": "Définir le statut",
    "upgradeEpub": "Convertir l’EPUB",
    "clearCache": "Vider le cache",
    "recomputeAlignmentReports": "Recalculer le rapport d’alignement",
    "recomputeAlignmentReportsDone": "{count, plural, one {# rapport d’alignement recalculé} other {# rapports d’alignement recalculés}}",
    "recomputeAlignmentReportsFailed": "Échec du recalcul des rapports d’alignement",
    "merge": "Fusionner les livres",
    "mergeInto": "Fusionner dans",
    "deleteTitle": "Supprimer {count, plural, one {# livre} other {# livres}} ?",
    "deleteDescription": "Les fichiers de votre dossier de ressources seront supprimés. Cette action est irréversible.",
    "deleteKeepsReferences": "Les fichiers de vos dossiers d’import (référencés sur place) restent sur le disque.",
    "deleteConfirm": "Voulez-vous vraiment supprimer <strong>{title}</strong> ?",
    "deleteConfirmByAuthor": "Voulez-vous vraiment supprimer <strong>{title}</strong> ({author}) ?",
    "deleteConfirmMany": "Voulez-vous vraiment supprimer ces <strong>{count, number}</strong> livres ?",
    "deleteRemainingFiles": "Ces fichiers resteront sur le disque :",
    "deletePreventReimport": "{count, plural, one {Empêcher la réimportation de ce livre} other {Empêcher la réimportation de ces livres}}",
    "clearCacheTitle": "Vider le cache de {count, plural, one {# livre} other {# livres}} ?",
    "clearCacheDescription": "Supprime du cache l’audio traité, les transcriptions et les données d’alignement. Les fichiers sources sont conservés.",
    "clearCacheMeasuring": "Calcul de la taille du cache…",
    "clearCacheEmpty": "Rien n’est en cache pour {count, plural, one {ce livre} other {ces livres}}.",
    "clearCacheUsage": "Cela libère {size}.",
    "processTitle": "Lancer le traitement de {count, plural, one {# livre} other {# livres}} ?",
    "processDescription": "Lance la chaîne de traitement audio pour les livres sélectionnés.",
    "upgradeTitle": "Convertir l’EPUB de {count, plural, one {# livre} other {# livres}} ?",
    "upgradeDescription": "Convertit sur place les fichiers EPUB 2 en EPUB 3.",
    "upgradeStarted": "Conversion EPUB lancée",
    "mergeTitle": "Fusionner {target1} + {target2} ?",
    "mergeSuccess": "Livres fusionnés",
    "mergeFailed": "Échec de la fusion des livres",
    "mergeDescription": "Les deux livres seront réunis en un seul, qui contiendra l’ebook et le livre audio. Cette action est irréversible.",
    "relocateToInternal": "Transférer vers le stockage interne",
    "relocateToInternalTitle": "Transférer {count, plural, one {# livre} other {# livres}} vers le stockage interne ?",
    "relocateToInternalDescription": "Transfère les fichiers externes référencés vers le dossier de ressources interne de la bibliothèque. Une règle d’exclusion est ajoutée pour l’emplacement d’origine afin que l’analyse ne les réimporte pas.",
    "relocateToInternalSuccess": "Fichiers transférés vers le stockage interne",
    "relocateToInternalFailed": "Échec du transfert des fichiers",
    "relocateModeCopy": "Copier (conserver les originaux)",
    "relocateModeMove": "Déplacer (supprimer les originaux)",
    "relocateModeHardlink": "Lien physique (partager l’espace disque)",
    "relocateModeLabel": "Mode de transfert",
    "addToShelf": "Ajouter à une étagère",
    "newShelf": "Nouvelle étagère...",
    "addedToShelf": "{count, plural, one {# livre ajouté} other {# livres ajoutés}} à {name}",
    "addToShelfFailed": "Échec de l’ajout à l’étagère",
    "clearStatus": "Effacer le statut",
    "editShelves": "Modifier les étagères",
    "removedFromShelf": "{count, plural, one {# livre retiré} other {# livres retirés}} de {name}",
    "processingUnavailable": "Indisponible pour : {books}",
    "updateShelfFailed": "Échec de la mise à jour de l’étagère",
    "importMetadataEach": "Importer les métadonnées une à une",
    "addMetadataAutomatically": "Ajouter les métadonnées automatiquement",
    "bulkMetadataImport": {
      "title": "Ajouter les métadonnées automatiquement",
      "description": "Lancer une recherche pour {count, plural, one {# livre sélectionné} other {# livres sélectionnés}} et remplir les champs vides. Les champs déjà renseignés restent inchangés.",
      "threshold": "{provider} : {confidence} ou mieux",
      "changeInSettings": "<link>Modifier dans les paramètres</link>",
      "start": "Lancer",
      "stop": "Arrêter",
      "progress": "{done, number} sur {count, plural, one {# livre} other {# livres}}",
      "summary": "{applied, plural, one {# livre mis à jour} other {# livres mis à jour}}, {review, plural, one {# à vérifier} other {# à vérifier}}",
      "review": "Vérifier {count, plural, one {# livre} other {# livres}}",
      "status": {
        "pending": "En attente",
        "running": "Recherche en cours",
        "applied": "{count, plural, =0 {Rien à remplir} one {# champ rempli} other {# champs remplis}}",
        "unsure": "Aucune correspondance sûre",
        "noMatch": "Introuvable",
        "failed": "Échec",
        "notSearched": "Non recherché"
      }
    }
  },
  "ShelfPage": {
    "breadcrumb": "Étagères",
    "emptyShelf": "Cette étagère est vide",
    "adjustFilters": "Essayez de modifier votre recherche ou vos filtres",
    "goToAllShelves": "Toutes les étagères"
  },
  "ShelvesPage": {
    "title": "Étagères",
    "emptyShelf": "Cette étagère est vide",
    "adjustFilters": "Essayez de modifier votre recherche ou vos filtres",
    "selectAShelf": "Sélectionnez une étagère pour voir ses livres"
  },
  "CollectionPage": {
    "breadcrumb": "Collections",
    "goToAllCollections": "Toutes les collections",
    "emptyCollection": "Cette collection est vide",
    "adjustFilters": "Essayez de modifier votre recherche ou vos filtres"
  },
  "ShelfFilterEditor": {
    "condition": "Condition",
    "andGroup": "Groupe ET",
    "orGroup": "Groupe OU",
    "addCondition": "Ajouter une condition",
    "add": "Ajouter",
    "and": "ET",
    "or": "OU",
    "not": "NON",
    "allMatch": "toutes vraies",
    "anyMatch": "au moins une vraie",
    "mustNotMatch": "ne doit pas correspondre",
    "loadingPreview": "Chargement de l’aperçu...",
    "completeFilter": "Complétez le filtre pour voir l’aperçu",
    "noMatches": "Aucun livre ne correspond à ce filtre",
    "matchCount": "{count, plural, one {# livre correspond} other {# livres correspondent}}",
    "to": "et",
    "axisDimension": "Axe...",
    "qualifier": {
      "overall": "Globale",
      "anyType": "Tous types",
      "anyRole": "Tous rôles",
      "mainSeries": "Série principale"
    },
    "countToggle": "Filtrer selon le nombre",
    "noItemsFound": "Aucun élément trouvé",
    "commaSeparatedValues": "Valeurs séparées par des virgules...",
    "enterValue": "Saisir une valeur...",
    "selectTags": "Rechercher des étiquettes...",
    "selectCollections": "Rechercher des collections...",
    "selectSeries": "Rechercher des séries...",
    "selectCreators": "Rechercher des contributeurs...",
    "selectStatuses": "Rechercher des statuts...",
    "selectStatus": "Sélectionner un statut...",
    "selectMediaType": "Sélectionner...",
    "searchFormats": "Rechercher des formats...",
    "operators": {
      "is": "est",
      "isNot": "n’est pas",
      "contains": "contient",
      "notContains": "ne contient pas",
      "startsWith": "commence par",
      "endsWith": "se termine par",
      "greaterThan": "plus de",
      "lessThan": "moins de",
      "greaterOrEqual": "au moins",
      "lessOrEqual": "au plus",
      "between": "entre",
      "before": "avant",
      "after": "après",
      "includes": "au moins une valeur parmi",
      "includesAll": "toutes les valeurs",
      "excludes": "exclut",
      "isAnyOf": "est parmi",
      "isNoneOf": "n’est pas parmi",
      "isEmpty": "est vide",
      "isNotEmpty": "n’est pas vide",
      "count": "Nombre"
    },
    "numericPlaceholders": {
      "rating": "Note...",
      "duration": "Secondes...",
      "pageCount": "Pages...",
      "fileSize": "Octets...",
      "default": "Valeur..."
    },
    "units": {
      "sec": "s",
      "pages": "pages",
      "bytes": "octets"
    },
    "fieldGroups": {
      "text": "Texte",
      "dates": "Dates",
      "review": "Notes et avis",
      "relations": "Relations",
      "creators": "Auteurs / contributeurs",
      "media": "Média et taille",
      "alignment": "Alignement"
    },
    "duplicate": "Dupliquer",
    "pickValue": "Choisir une valeur",
    "presets": "Ajout rapide",
    "preset": {
      "highlyRated": "Bien notés (4+)",
      "audiobooksOnly": "Livres audio uniquement",
      "ebooksOnly": "Ebooks uniquement",
      "hasReadaloud": "Avec livre audio-texte",
      "hasReview": "Avec avis",
      "unrated": "Sans note",
      "longBooks": "Longs livres (300 pages et plus)",
      "authorIsNarrator": "L’auteur est le narrateur"
    },
    "durationHours": "h",
    "durationMinutes": "min",
    "fileSizeUnit": {
      "bytes": "o",
      "kb": "Ko",
      "mb": "Mo",
      "gb": "Go"
    },
    "selectValues": "Rechercher des valeurs..."
  },
  "ShelfFilterIssues": {
    "retiredField": "<field>{old}</field> n’est plus disponible. Utilisez <field>{new}</field> à la place.",
    "retiredFieldNoReplacement": "<field>{old}</field> n’est plus disponible.",
    "unknownField": "{field} n’est pas un champ connu de cette version de Storyteller.",
    "invalidCondition": "La condition sur <field>{field}</field> n’est plus valide : {message}",
    "unparseable": "Le filtre enregistré n’a pas pu être lu.",
    "retiredFieldShort": "n’est plus disponible.",
    "unknownFieldShort": "n’est pas un champ connu de cette version de Storyteller.",
    "shelfBroken": "Le filtre de cette étagère doit être mis à jour",
    "openToFix": "Ouvrez l’étagère pour le corriger.",
    "editShelf": "Modifier l’étagère",
    "useReplacement": "Utiliser <field>{new}</field>",
    "fixConditions": "Corrigez les conditions surlignées pour voir un aperçu"
  },
  "ShelfEditor": {
    "editTitle": "Modifier l’étagère",
    "createTitle": "Créer une étagère",
    "editDescription": "Modifiez les réglages de votre étagère.",
    "createDescription": "Créez une étagère avec des filtres dynamiques ou une sélection manuelle.",
    "name": "Nom",
    "namePlaceholder": "Mon étagère",
    "nameRequired": "Le nom est obligatoire",
    "description": "Description",
    "descriptionPlaceholder": "Description facultative...",
    "iconAndColor": "Icône et couleur",
    "bookSelection": "Sélection des livres",
    "clearFilter": "Effacer le filtre",
    "dynamicFilter": "Filtre dynamique",
    "manual": "Manuelle",
    "clearSelection": "Effacer la sélection",
    "sortAndLimit": "Tri et limite",
    "sortBy": "Trier par",
    "limit": "Limite",
    "limitAll": "Tous",
    "searchBooks": "Rechercher par titre ou auteur...",
    "noBooksFound": "Aucun livre trouvé",
    "searchToAdd": "Recherchez des livres à ajouter à cette étagère",
    "orderBy": {
      "createdAt": "Date d’ajout",
      "updatedAt": "Date de mise à jour",
      "title": "Titre",
      "publicationDate": "Date de publication",
      "releaseDate": "Date de sortie",
      "rating": "Note"
    },
    "orderDirection": {
      "desc": "Décroissant",
      "asc": "Croissant"
    }
  },
  "SeriesDialog": {
    "editTitle": "Modifier la série",
    "createTitle": "Créer une série",
    "editDescription": "Modifiez le nom, la description et l’ordre de lecture de la série.",
    "createDescription": "Créez une nouvelle série pour regrouper des livres liés.",
    "name": "Nom",
    "namePlaceholder": "Ma série",
    "nameRequired": "Le nom est obligatoire",
    "description": "Description",
    "descriptionPlaceholder": "Description facultative...",
    "books": "Livres",
    "booksInSeries": "Livres de cette série",
    "createBooksHint": "Une série doit contenir au moins un livre. Les livres ajoutés vont à la fin ; faites-les glisser dans les cases numérotées pour définir l’ordre.",
    "editBooksHint": "Faites glisser un livre dans une case numérotée ou saisissez son numéro. Plusieurs livres peuvent partager un numéro et des cases peuvent rester vides.",
    "existingName": "Une série nommée « {name} » existe déjà. Ces livres y seront ajoutés au lieu de créer une nouvelle série.",
    "similarName": "Une série nommée « {name} » existe déjà. Une série distincte au nom presque identique sera créée.",
    "booksLoadError": "Impossible de charger tous les livres de cette série.",
    "tryAgain": "Réessayer"
  },
  "SeriesOrderEditor": {
    "noNumber": "Sans numéro",
    "empty": "Vide",
    "hideRun": "· masquer #{start}–{end}",
    "expandableRun": "#{start}–{end} vides · afficher",
    "expandableRunNext": "#{start}–{end} vides · afficher les {count} suivants",
    "insertBox": "Insérer une case vide ici (décale ce livre et les suivants d’un rang vers le bas)",
    "insertBoxLabel": "Insérer une case vide à la position {box}, en décalant les livres suivants d’un rang vers le bas",
    "removeBox": "Retirer cette case vide (remonte les livres suivants d’un rang)",
    "removeBoxLabel": "Retirer la case vide {box}, en remontant les livres suivants d’un rang",
    "moveBook": "Déplacer {title}",
    "bookNumber": "Numéro dans la série : {title}",
    "removeBook": "Retirer de la série",
    "removeBookLabel": "Retirer {title} de la série"
  },
  "SettingsPage": {
    "title": "Paramètres",
    "breadcrumb": "Paramètres",
    "preferences": "Préférences",
    "saveSettings": "Enregistrer les paramètres",
    "exportSettings": "Exporter les paramètres en JSON",
    "lockedSettings": "Certains paramètres sont gérés par le fichier de configuration et ne peuvent pas être modifiés ici.",
    "invalidScheduleInterval": "Saisissez un intervalle en minutes qui divise exactement une heure (comme 15 ou 30), ou un nombre entier d’heures qui divise exactement une journée (comme 120 ou 1440 minutes).",
    "emptyCronExpression": "Saisissez une expression cron ou désactivez la planification.",
    "lockedSettingTooltip": "Ce paramètre est verrouillé, car il est géré par le fichier de configuration.",
    "advanced": "Avancé",
    "settingsSavedSuccessfully": "Paramètres enregistrés",
    "failedToSaveSettings": "Échec de l’enregistrement des paramètres",
    "searchSettings": "Rechercher...",
    "formHasErrors": "{count, plural, one {# erreur} other {# erreurs}}",
    "sidebar": {
      "settings": "Configuration",
      "administration": "Administration",
      "noMatches": "Aucun résultat"
    },
    "changelog": {
      "title": "Journal des modifications",
      "noChangelogEntriesFound": "Aucune entrée dans le journal des modifications.",
      "loadMore": "Charger plus",
      "currentlyOn": "Version actuelle : {version} (dernière : {latest})",
      "current": "actuelle",
      "new": "nouvelle",
      "showBetaVersions": "Afficher les versions bêta",
      "hideBetaVersions": "Masquer les versions bêta"
    },
    "tabs": {
      "files": {
        "title": "Fichiers",
        "sections": {
          "importRules": {
            "title": "Règles d’import",
            "watchRulesDescription": "Si vous ajoutez un livre à ces dossiers ou en modifiez un, Storyteller l’importera.",
            "ignoreRulesDescription": "Storyteller ignorera ces chemins lors des analyses.",
            "description": "Storyteller peut importer automatiquement les livres placés dans certains dossiers. Configurez ce comportement ici.",
            "defaultImportMode": "Mode d’import par défaut",
            "defaultEpub2Strategy": "Conversion EPUB 2",
            "defaultEpub2StrategyTip": "Storyteller ne lit que l’EPUB 3 : les fichiers EPUB 2 sont donc convertis à l’import. Le mode copie convertit toujours la copie, quel que soit le choix fait ici.",
            "epub2Strategy": "Stratégie EPUB 2",
            "epub2BackupSuffix": "Suffixe du fichier renommé",
            "epub2BackupSuffixTip": "{placeholder} est remplacé par le numéro de version EPUB du fichier (2 ou 3).",
            "defaultAudioStrategy": "Transcodage des livres audio",
            "defaultAudioStrategyTip": "Lorsque vous choisissez un codec ci-dessous, les livres audio sont transcodés dans ce format à l’import. Choisissez Ignorer, ou laissez le codec par défaut, pour importer les fichiers audio tels quels.",
            "audioStrategyNeedsCodec": "Rien ne sera transcodé tant que vous n’aurez pas choisi un codec ci-dessous.",
            "audioStrategy": "Transcodage des livres audio",
            "audioTranscodeSuffix": "Suffixe du fichier transcodé",
            "audioTranscodeSuffixTip": "Suffixe ajouté au nom de chaque fichier transcodé, placé à côté des fichiers audio d’origine.",
            "renameSuffixTitle": "Renommer les fichiers transcodés ?",
            "renameSuffixDescription": "Les fichiers transcodés existants utilisent le suffixe « {from} ». Les renommer avec « {to} » ? Les fichiers dont le nouveau nom existe déjà restent inchangés.",
            "renameSuffixConfirm": "Renommer",
            "renameSuffixCancel": "Annuler",
            "renameSuffixSuccess": "{queued, plural, =0 {Rien à renommer} one {Renommage des fichiers de # livre} other {Renommage des fichiers de # livres}}",
            "renameSuffixError": "Impossible de renommer les fichiers transcodés",
            "codec": "Codec d’import",
            "codecDescription": "Codec vers lequel les livres audio importés sont transcodés.",
            "codecTip": "OPUS produit les fichiers les plus légers, mais demande plus de puissance de calcul et n’est pas encore lu par les appareils Boox.",
            "codecDefault": "Par défaut",
            "codecOpus": "OPUS",
            "codecMp3": "MP3",
            "codecAac": "AAC",
            "bitrate": "Débit audio",
            "bitrateDefault": "Par défaut (32 kbit/s)",
            "mp3BitrateDefault": "Par défaut",
            "parallelTranscodes": "Fichiers à transcoder simultanément",
            "parallelTranscodesTip": "Le transcodage d’un fichier n’utilise qu’un seul cœur de processeur : Storyteller en transcode donc plusieurs à la fois.",
            "importMode": "Mode d’import",
            "importCollections": "Ajouter aux collections",
            "importCollectionsAdd": "Ajouter une collection",
            "noCollections": "Aucune collection trouvée.",
            "addWatchRule": "Ajouter une règle d’import",
            "addWatchRuleDescription": "Storyteller recherchera de nouveaux livres dans ce dossier.",
            "addIgnoreRule": "Ajouter une règle d’exclusion",
            "addIgnoreRuleDescription": "Storyteller ignorera ce chemin lors des analyses.",
            "searchWatchRules": "Rechercher une règle d’import…",
            "noWatchRules": "Aucune règle d’import.",
            "noWatchRulesMatchSearch": "Aucune règle d’import ne correspond à votre recherche.",
            "searchIgnoreRules": "Rechercher une règle d’exclusion…",
            "noIgnoreRules": "Aucune règle d’exclusion.",
            "noIgnoreRulesMatchSearch": "Aucune règle d’exclusion ne correspond à votre recherche.",
            "searchAutoIgnoreRules": "Rechercher une exclusion automatique…",
            "autoIgnoreRulesDescription": "Si un livre ne s’importe pas, recherchez ici son chemin ou son titre.",
            "autoIgnoreRulesTip": "Storyteller ajoute ces règles lorsqu’un livre est transféré vers le stockage interne, sauvegardé ou supprimé avec blocage de la réimportation.",
            "noAutoIgnoreRules": "Aucune exclusion automatique.",
            "noAutoIgnoreRulesMatchSearch": "Aucune exclusion automatique ne correspond à votre recherche.",
            "showingRules": "{start, number}–{end, number} sur {total, number}",
            "showingRulesTotal": "{total, number} sur {totalAuto, number}.",
            "watch": "Import",
            "ignore": "Exclusion",
            "autoIgnore": "Exclusion automatique",
            "pickFolderFirst": "Choisissez d’abord un dossier.",
            "duplicatePath": "Une règle existe déjà pour ce chemin.",
            "addRule": "Ajouter la règle",
            "deleteRule": "Supprimer la règle",
            "selectAll": "Tout sélectionner",
            "clearSelection": "Tout désélectionner",
            "deleteSelected": "Supprimer {count, number}",
            "previousPage": "Précédent",
            "nextPage": "Suivant",
            "pageOf": "Page {page, number} sur {total, number}",
            "noLinkedBook": "Aucun livre associé",
            "ignoreSources": {
              "config": "Configuration",
              "importRelocated": "Transféré",
              "importBackup": "Copie de sauvegarde",
              "importPreventReimport": "Blocage de la réimportation"
            }
          },
          "scanning": {
            "title": "Analyse",
            "description": "Les analyses recherchent les fichiers nouveaux, modifiés, déplacés et manquants.",
            "scanNowLink": "Analyser la bibliothèque maintenant",
            "enableScheduledScans": "Planifier les analyses",
            "scanInterval": "Intervalle d’analyse (minutes)",
            "showAdvancedCron": "Utiliser plutôt une expression cron",
            "showSimpleInterval": "Utiliser plutôt un intervalle simple",
            "cronExpression": "Expression cron",
            "cronExpressionTip": "Minute, heure, jour, mois, jour de la semaine. Évaluée dans le fuseau horaire du serveur.",
            "cronHelper": "Aide sur les expressions cron (crontab.guru)"
          }
        }
      },
      "metadata": {
        "title": "Métadonnées",
        "sections": {
          "readBehavior": {
            "title": "Métadonnées des fichiers",
            "description": "Façon dont les analyses appliquent les métadonnées lues dans les fichiers.",
            "tip": "Fusionner convient à la plupart des bibliothèques. Si vous modifiez aussi vos livres avec un autre outil, comme Calibre ou Audiobookshelf, choisissez Toujours remplacer pour que ces modifications apparaissent ici."
          },
          "metadataProviders": {
            "title": "Sources de métadonnées",
            "description": "Recherchez des métadonnées et des couvertures dans ces sources depuis la page d’un livre.",
            "tip": "Audnexus fournit les informations des livres audio d’Audible. Hardcover fournit les informations, notes et couvertures des livres. Apple Books fournit des couvertures.",
            "unavailable": "Indisponible sur ce serveur",
            "unavailableTip": "Le module de métadonnées n’a pas pu être chargé. Il est fourni pour macOS, Linux et Windows en x64 et arm64.",
            "noTokenNeeded": "Prêt",
            "tokenMissing": "Jeton requis",
            "tokenSaved": "Jeton enregistré",
            "tokenFromConfig": "Jeton défini dans le fichier de configuration",
            "tokenFromEnv": "Jeton défini par HARDCOVER_API_TOKEN",
            "tokenUnreadable": "Le jeton enregistré n’est plus lisible. Saisissez-le à nouveau.",
            "tokenLabel": "Jeton d’API",
            "tokenTip": "Votre jeton se trouve sur hardcover.app, dans Settings puis API access. Storyteller le vérifie auprès de Hardcover avant de l’enregistrer.",
            "tokenPlaceholder": "Collez votre jeton Hardcover",
            "tokenReplacePlaceholder": "Collez un nouveau jeton pour remplacer celui enregistré",
            "tokenRejected": "Hardcover n’a pas accepté ce jeton.",
            "tokenUnverified": "Impossible de joindre Hardcover pour vérifier ce jeton. Réessayez plus tard.",
            "thresholdLabel": "Appliquer automatiquement à partir de",
            "thresholdTip": "L’ajout automatique de métadonnées remplit les champs vides sans confirmation, à partir d’une correspondance de ce niveau ou mieux."
          },
          "defaultStatus": {
            "title": "Statut par défaut",
            "label": "Statut par défaut des nouveaux livres",
            "none": "Aucun (sans statut)"
          }
        }
      },
      "processing": {
        "title": "Traitement",
        "sections": {
          "alignment": {
            "title": "Alignement",
            "autoAlign": "Aligner automatiquement les nouveaux livres",
            "autoAlignDescription": "Lance l’alignement d’un livre dès qu’il dispose à la fois d’un ebook et d’un livre audio.",
            "autoAlignTip": "S’applique lorsqu’un livre est ajouté avec les deux formats, ou lorsque le second format est ajouté plus tard. Les livres déjà présents dans votre bibliothèque ne sont pas mis en file d’attente à l’activation.",
            "autoExclude": "Ignorer automatiquement les pages liminaires et annexes",
            "autoExcludeDescription": "Les couvertures, sommaires, pages de copyright et index sont laissés de côté.",
            "tabLocal": "Sur ce serveur",
            "tabRemote": "Sur un autre serveur",
            "ctcDevice": "Périphérique",
            "ctcDeviceDescription": "Choisissez CPU si l’alignement plante.",
            "ctcEngine": "Emplacement de la transcription",
            "ctcEngines": {
              "ctc-local": {
                "label": "Sur ce serveur",
                "description": "S’exécute sur la machine qui héberge Storyteller."
              },
              "ctc-server": {
                "label": "Sur un autre serveur",
                "description": "Délègue l’étape d’analyse à un serveur estie sur une machine (espérons-le !) plus rapide, par exemple un PC avec GPU. Lancez-en un là-bas avec npx estie@latest serve."
              }
            },
            "ctcServerUrl": "URL du serveur",
            "ctcServerUrlDescription": "p. ex. http://192.168.1.19:8765",
            "ctcServerApiKey": "Clé d’API",
            "ctcServerApiKeyDescription": "Clé fournie au démarrage du serveur.",
            "ctcServerTest": "Tester la connexion",
            "ctcServerConnected": "Connecté, s’exécute sur {device}",
            "ctcServerUnreachable": "Impossible de joindre le serveur",
            "ctcDevices": {
              "auto": "Auto",
              "cpu": "CPU",
              "webgpu": "GPU (WebGPU)",
              "cuda": "GPU (CUDA)",
              "dml": "GPU (DirectML)",
              "mlx": "GPU (Apple Silicon)"
            },
            "ctcModel": "Modèle",
            "ctcModelLanguages": "Langues disponibles : {languages}.",
            "ctcDtype": "Précision",
            "ctcDtypeDescription": "Sur GPU, la demi-précision est utilisée automatiquement pour accélérer la transcription, sauf si vous choisissez la pleine précision. Cela ne devrait guère influer sur la qualité de l’alignement.",
            "ctcDtypes": {
              "auto": "Automatique",
              "fp32": "Pleine précision",
              "fp16": "Demi-précision"
            },
            "ctcBatchSize": "Segments par lot",
            "ctcBatchSizePlaceholder": "Automatique",
            "ctcBatchSizeDescription": "Une valeur plus élevée est plus rapide sur GPU et consomme plus de mémoire.",
            "ctcModels": {
              "mms": "MMS uniquement",
              "quartznet15x5": "Automatique",
              "citrinet256": "Citrinet 256",
              "citrinet512": "Citrinet 512",
              "citrinet1024": "Citrinet 1024"
            },
            "autoExcludeTip": "Les chapitres qui ne sont que parfois lus, comme les avant-propos et les dédicaces, sont tout de même alignés et signalés dans le rapport. Vous pouvez inclure ou exclure n’importe quel chapitre depuis le rapport.",
            "ctcModelTip": "Le mode automatique utilise QuartzNet lorsqu’un modèle existe pour la langue du livre, et MMS dans le cas contraire.",
            "ctcDtypeTip": "Le mode automatique utilise la demi-précision sur GPU et la pleine précision sur CPU.",
            "ctcBatchSizeTip": "Nombre de segments audio que le modèle examine en une fois. Cela ne compte que si l’alignement est déjà rapide."
          },
          "readaloud": {
            "title": "Livre audio-texte",
            "description": "Emplacement d’enregistrement des nouveaux livres audio-texte pour les livres qui n’ont pas été téléversés via le client web.",
            "locationType": "Type d’emplacement",
            "locationTypeSuffix": "À côté de la source, avec un suffixe",
            "locationTypeSiblingFolder": "À côté de la source, dans un dossier",
            "locationTypeCustomFolder": "Dans un dossier personnalisé",
            "locationTypeInternal": "Dans le dossier interne de Storyteller",
            "cleanCacheAfterReadaloud": "Nettoyer le cache après l’alignement",
            "cleanCacheAfterReadaloudDescription": "Économise de l’espace disque, mais réaligner un livre plus tard repart de zéro.",
            "previewLabel": "Enregistré sous",
            "cleanCacheAfterReadaloudTip": "Supprime l’audio traité, les transcriptions et les données d’alignement une fois le livre audio-texte créé. Laissez désactivé pour réaligner des livres plus tard sans les transcrire à nouveau.",
            "clearCacheLink": "Vider le cache maintenant"
          }
        }
      },
      "server": {
        "title": "Serveur",
        "sections": {
          "identity": {
            "title": "Identité du serveur",
            "libraryName": "Nom de la bibliothèque",
            "webUrl": "URL web",
            "webUrlDescription": "Utilisée dans les e-mails et le flux OPDS.",
            "serverIcon": "Icône du serveur",
            "serverIconDescription": "Affichée dans les clients qui se connectent à ce serveur et utilisée comme favicon.",
            "serverIconUpload": "Téléverser une icône",
            "serverIconReplace": "Remplacer l’icône",
            "serverIconRemove": "Supprimer",
            "serverIconError": "Impossible de téléverser cette image"
          },
          "auth": {
            "title": "Authentification",
            "providerType": "Type de fournisseur",
            "providerTypeBuiltIn": "Intégré",
            "providerTypeCustom": "Personnalisé",
            "provider": "Fournisseur",
            "name": "Nom *",
            "type": "Type de fournisseur",
            "typeOidc": "OIDC",
            "typeOauth": "OAuth",
            "callbackUrl": "Définir l’URL de rappel sur",
            "issuer": "Émetteur",
            "issuerRequired": "(requis pour certains fournisseurs)",
            "issuerCustomRequired": "*",
            "issuerPlaceholder": "https://auth.example.com",
            "clientId": "ID client *",
            "clientSecret": "Secret client *",
            "addProvider": "Ajouter un fournisseur",
            "allowRegistration": "Autoriser l’inscription",
            "allowRegistrationDescription": "Créer automatiquement un compte pour les nouveaux utilisateurs de ce fournisseur.",
            "groupPermissions": "Permissions des groupes",
            "groupPermissionsDescription": "Associe les groupes OIDC à des permissions. Si cette option est renseignée, les utilisateurs n’appartenant à aucun groupe listé se verront refuser l’accès.",
            "groupName": "Nom du groupe",
            "permissions": "Permissions",
            "adminPreset": "Administrateur",
            "basicPreset": "Standard",
            "addGroup": "Ajouter un groupe",
            "disablePasswordLogin": "Désactiver la connexion par mot de passe",
            "disablePasswordLoginDescriptionEnabled": "N’autorise la connexion que via les fournisseurs d’authentification configurés. La plupart des clients OPDS ne prennent pas en charge OAuth.",
            "disablePasswordLoginDescriptionDisabled": "Nécessite un fournisseur d’authentification avec un groupe pouvant modifier les paramètres du serveur."
          },
          "upload": {
            "title": "Téléversement",
            "overriddenWarning": "La taille maximale des fragments est imposée par la variable d’environnement STORYTELLER_MAX_UPLOAD_CHUNK_SIZE. Modifiez cette variable pour changer la valeur, ou supprimez-la pour configurer la valeur ici.",
            "enableMaxChunkSize": "Limiter la taille des fragments",
            "enableMaxChunkSizeDescription": "À n’activer que si votre proxy inverse ou votre hébergeur impose une taille maximale de requête qui pose problème.",
            "maxChunkSize": "Taille maximale des fragments (octets)",
            "maxChunkSizeTip": "La valeur par défaut de 100 Mo est la taille maximale de requête de Cloudflare."
          },
          "email": {
            "title": "E-mail",
            "description": "Utilisé pour les invitations et les réinitialisations de mot de passe.",
            "smtpHost": "Hôte SMTP",
            "smtpPort": "Port SMTP",
            "smtpFrom": "Adresse d’expédition SMTP",
            "smtpUsername": "Nom d’utilisateur SMTP",
            "smtpPassword": "Mot de passe SMTP",
            "connectionSecurity": "Sécurité de la connexion",
            "connectionStarttls": "STARTTLS",
            "connectionTls": "TLS",
            "rejectSelfSigned": "Refuser les certificats TLS autosignés",
            "connectionSecurityTip": "STARTTLS fait passer une connexion en clair à TLS. En cas d’erreur sur la version de TLS, essayez STARTTLS."
          },
          "opds": {
            "title": "OPDS",
            "tip": "OPDS est un standard ouvert de publication de catalogues d’ebooks auxquels les applications de lecture peuvent s’abonner.",
            "enabled": "Activer OPDS",
            "enabledDescription": "Permet aux applications de lecture compatibles de parcourir et télécharger votre bibliothèque.",
            "pageSize": "Taille des pages",
            "formats": "Formats",
            "formatsTip": "Détermine les formats qui apparaissent dans le flux OPDS.",
            "formatReadaloud": "Livre audio-texte",
            "formatEbook": "Ebook",
            "formatAudiobook": "Livre audio",
            "sort": "Ordre par défaut",
            "sortTip": "Utilisé pour Tous les livres et les autres listes sans ordre propre. Les séries gardent leur ordre de lecture, les notes affichent les meilleures en premier et les étagères gardent l’ordre que vous avez défini. Les applications compatibles avec les facettes OPDS peuvent choisir un autre ordre.",
            "sortDirection": "Sens",
            "sortAsc": "Croissant",
            "sortDesc": "Décroissant",
            "urlsTitle": "URL des flux",
            "urlV1": "OPDS 1.2 (le plus largement pris en charge)",
            "urlV2": "OPDS 2.0 (JSON)"
          },
          "updates": {
            "title": "Mises à jour",
            "description": "Application Storyteller Server {version}",
            "channelLabel": "Canal de mise à jour",
            "channelStable": "Stable",
            "channelStableDescription": "Versions stables uniquement. Les versions préliminaires ne sont jamais installées automatiquement.",
            "channelBeta": "Bêta",
            "channelBetaDescription": "Versions bêta et release candidates, ainsi que toutes les versions stables. Revenir à Stable ne rétrogradera pas l’application : vous devrez installer manuellement la dernière version stable.",
            "channelEdge": "Toutes les versions",
            "channelEdgeDescription": "Toutes les versions, y compris alpha et expérimentales. Revenir à Stable ou Bêta ne rétrogradera pas l’application : vous devrez installer manuellement la dernière version stable ou bêta.",
            "channelSaveFailed": "Impossible d’enregistrer le canal de mise à jour",
            "checkNow": "Rechercher des mises à jour…"
          }
        }
      },
      "users": {
        "title": "Utilisateurs",
        "permissions": {
          "admin": "Administrateur",
          "basic": "Standard",
          "save": "Enregistrer les permissions",
          "bookCreate": "Téléverser de nouveaux livres",
          "bookRead": "Voir les informations des livres",
          "bookProcess": "Gérer le traitement des livres",
          "bookDownload": "Télécharger les livres",
          "bookList": "Lister tous les livres",
          "bookDelete": "Supprimer des livres",
          "bookUpdate": "Modifier les informations des livres",
          "collectionCreate": "Créer des collections",
          "inviteList": "Voir les invitations",
          "inviteDelete": "Supprimer des invitations",
          "userCreate": "Inviter de nouveaux utilisateurs",
          "userList": "Lister tous les utilisateurs",
          "userRead": "Voir les informations des autres utilisateurs",
          "userDelete": "Supprimer des utilisateurs",
          "userUpdate": "Modifier les permissions des autres utilisateurs",
          "settingsUpdate": "Modifier les paramètres du serveur",
          "createCollections": "Créer des collections",
          "userPasswordReset": "Réinitialiser les mots de passe des utilisateurs"
        },
        "sections": {
          "users-invites": {
            "title": "Invitations",
            "description": "Gérez les invitations en attente sur votre serveur.",
            "invites": "Invitations",
            "email": "E-mail",
            "inviteUser": "Inviter un utilisateur",
            "inviteSent": "Invitation envoyée.",
            "inviteAnother": "Inviter un autre utilisateur",
            "inviteFailed": "Échec de l’invitation",
            "inviteFailedDescription": "Une erreur est survenue lors de l’envoi de l’invitation. Consultez les journaux du serveur pour plus d’informations.",
            "inviteFailedButton": "Réessayer",
            "enablePasswordLogin": "Activez la connexion par mot de passe pour inviter des utilisateurs par e-mail",
            "createInvite": "Créer une invitation"
          },
          "users-list": {
            "title": "Utilisateurs",
            "description": "Gérez vos utilisateurs.",
            "sendPasswordReset": "Envoyer un lien de réinitialisation du mot de passe",
            "passwordResetSent": "Lien de réinitialisation envoyé à {email}",
            "passwordResetFailed": "Impossible d’envoyer le lien de réinitialisation"
          }
        }
      },
      "maintenance": {
        "title": "Maintenance",
        "sections": {
          "scan": {
            "title": "Analyse de la bibliothèque",
            "description": "Relit tous les chemins d’import et toutes les métadonnées des livres, même pour les fichiers inchangés.",
            "scanLibrary": "Analyser la bibliothèque",
            "cancelScan": "Annuler l’analyse",
            "scanRunning": "Analyse en cours ({source})",
            "scheduleLink": "Modifier la planification des analyses"
          },
          "caches": {
            "title": "Caches",
            "description": "Fichiers mis en cache. Ils peuvent être supprimés sans perte de données pour gagner de la place, mais certaines opérations risquent d’être plus lentes.",
            "measuring": "Calcul en cours…",
            "processing": {
              "title": "Traitement",
              "description": "Conservé pour pouvoir réaligner les livres sans les transcrire à nouveau.",
              "books": "{count, plural, =0 {Aucun livre} one {# livre} other {# livres}}",
              "emissions": "Données d’analyse audio",
              "clear": "Vider",
              "confirmTitle": "Vider le cache de traitement ?",
              "confirmDescription": "Supprime {size} de données d’analyse audio. Réaligner un livre par la suite repartira de zéro. Les fichiers d’origine restent intacts.",
              "confirm": "Vider le cache",
              "success": "Cache de traitement vidé",
              "error": "Impossible de vider le cache de traitement",
              "autoCleanLink": "Nettoyer automatiquement après l’alignement"
            },
            "legacyProcessing": {
              "title": "Anciens fichiers de traitement",
              "description": "Fichiers de traitement issus d’anciennes versions de Storyteller. Peuvent être supprimés sans risque.",
              "books": "{count, plural, =0 {Aucun livre} one {# livre} other {# livres}}",
              "transcodedAudio": "Audio transcodé",
              "transcriptions": "Transcriptions",
              "clear": "Vider",
              "confirmTitle": "Supprimer les anciens fichiers de traitement ?",
              "confirmDescription": "Supprime {size} d’audio transcodé et de transcriptions. Les fichiers d’origine restent intacts.",
              "confirm": "Vider le cache",
              "success": "Anciens fichiers de traitement supprimés",
              "error": "Impossible de supprimer les anciens fichiers de traitement"
            },
            "images": {
              "title": "Images",
              "description": "Couvertures et autres images redimensionnées.",
              "files": "{count, plural, =0 {Aucun fichier} one {# fichier} other {# fichiers}}",
              "clear": "Vider",
              "confirmTitle": "Vider le cache d’images ?",
              "confirmDescription": "Supprime {size} d’images redimensionnées. Les couvertures se chargeront un peu plus lentement jusqu’à leur prochain redimensionnement.",
              "confirm": "Vider le cache",
              "success": "Cache d’images vidé",
              "error": "Impossible de vider le cache d’images"
            },
            "uploads": {
              "title": "Téléversements inachevés",
              "description": "Téléversements commencés il y a plus d’un jour et jamais terminés.",
              "files": "{count, plural, =0 {Aucun} one {# téléversement} other {# téléversements}}",
              "clear": "Supprimer",
              "confirmTitle": "Supprimer les téléversements inachevés ?",
              "confirmDescription": "Supprime {size} de fichiers partiellement téléversés. Les téléversements commencés depuis moins d’un jour sont conservés.",
              "confirm": "Supprimer les téléversements",
              "success": "Téléversements inachevés supprimés",
              "error": "Impossible de supprimer les téléversements inachevés"
            }
          },
          "transcodeAll": {
            "title": "Retranscodage en masse",
            "description": "Applique les paramètres d’import audio de l’onglet Fichiers à tous les livres audio de la bibliothèque. Les fichiers déjà dans l’encodage cible ne sont pas modifiés.",
            "button": "Tout retranscoder",
            "queueLink": "Voir la file d’attente",
            "gatedHint": "Rien ne sera transcodé tant qu’un mode de transcodage et un codec n’auront pas été choisis.",
            "importSettingsLink": "Ouvrir les paramètres d’import",
            "confirmTitle": "Retranscoder tous les livres audio ?",
            "confirmDescription": "Met en file d’attente une tâche de transcodage pour chaque livre audio de la bibliothèque, avec les paramètres d’import actuels. Selon la stratégie, les fichiers audio seront modifiés ou remplacés. Les fichiers déjà dans l’encodage cible ne sont pas réencodés.",
            "confirm": "Tout retranscoder",
            "success": "{enqueued, plural, =0 {Rien à transcoder} one {# livre en attente de transcodage} other {# livres en attente de transcodage}} ; {skipped, plural, =0 {aucun ignoré} one {# livre ignoré : déjà en file d’attente} other {# livres ignorés : déjà en file d’attente}}",
            "error": "Impossible de mettre en file d’attente les tâches de transcodage"
          },
          "leftovers": {
            "title": "Fichiers résiduels",
            "description": "Fichiers présents dans le dossier de ressources de Storyteller, mais référencés par aucun livre.",
            "measuring": "Calcul en cours…",
            "folders": {
              "title": "Dossiers de livres orphelins",
              "description": "Dossiers oubliés par accident dans le dossier de ressources, ou que vous y avez mis avec vos petites mains sales",
              "summary": "{count, plural, =0 {Aucun} one {# dossier} other {# dossiers}}",
              "show": "Afficher les dossiers",
              "hide": "Masquer les dossiers",
              "empty": "Vide",
              "deleteOne": "Supprimer {name}",
              "deleteAll": "Supprimer",
              "confirmOneTitle": "Supprimer ce dossier ?",
              "confirmOneDescription": "Supprime « {name} » et les {size} qu’il contient. Cette action est irréversible.",
              "confirmAllTitle": "Supprimer les dossiers résiduels ?",
              "confirmAllDescription": "Supprime {count, plural, one {# dossier} other {# dossiers}} contenant {size} de fichiers de traitement et de couvertures. Les dossiers qui contiennent encore des fichiers de livres sont conservés. Cette action est irréversible.",
              "confirm": "Supprimer",
              "success": "{count, plural, one {# dossier supprimé} other {# dossiers supprimés}}",
              "error": "Impossible de supprimer les dossiers",
              "bookFiles": "Fichiers de livres",
              "confirmOneBookFilesDescription": "Supprime « {name} » et les {size} qu’il contient, y compris des fichiers d’ebook, de livre audio ou de livre audio-texte absents de votre bibliothèque. Il s’agit peut-être de la seule copie. Cette action est irréversible."
            },
            "images": {
              "title": "Images inutilisées",
              "description": "Images stockées qu’aucun livre ni paramètre n’utilise.",
              "summary": "{count, plural, =0 {Aucune} one {# image} other {# images}}",
              "delete": "Supprimer",
              "confirmTitle": "Supprimer les images inutilisées ?",
              "confirmDescription": "Supprime {size} d’images inutilisées. Cette action est irréversible.",
              "confirm": "Supprimer",
              "success": "{count, plural, one {# image supprimée} other {# images supprimées}}",
              "error": "Impossible de supprimer les images"
            }
          },
          "logs": {
            "title": "Journaux du serveur",
            "description": "Les fichiers journaux sont supprimés automatiquement après la durée de conservation définie sur la page des journaux.",
            "summary": "{count, plural, =0 {Aucun fichier journal} one {# fichier journal} other {# fichiers journaux}}",
            "delete": "Tout supprimer",
            "confirmTitle": "Supprimer tous les journaux du serveur ?",
            "confirmDescription": "Supprime {size} de journaux, y compris tout ce qui a été consigné aujourd’hui. Cette action est irréversible.",
            "confirm": "Supprimer les journaux",
            "success": "Journaux du serveur supprimés",
            "error": "Impossible de supprimer les journaux du serveur",
            "viewLink": "Voir les journaux",
            "measuring": "Calcul en cours…"
          },
          "pathRewrite": {
            "title": "Réécrire les chemins de fichiers",
            "description": "Mettez à jour les chemins absolus enregistrés après avoir déplacé votre bibliothèque ou importé une base de données d’une autre machine. Les chemins commençant par l’ancien préfixe sont réécrits avec le nouveau.",
            "anchorMismatch": "Cette base de données a été utilisée pour la dernière fois avec le dossier de données « {anchor} », mais le serveur fonctionne maintenant avec « {current} ». Les chemins enregistrés peuvent pointer vers l’ancien emplacement.",
            "prefillFromAnchor": "Préremplir ancien → nouveau",
            "dismissAnchor": "Les chemins sont corrects, masquer",
            "rewriteFrom": "Les chemins commençant par",
            "rewriteTo": "Deviennent des chemins commençant par",
            "previewRewrite": "Aperçu",
            "previewing": "Préparation de l’aperçu…",
            "previewFailed": "Échec de l’aperçu de la réécriture",
            "noMatches": "Aucun chemin enregistré ne correspond à ce préfixe.",
            "matchSummary": "{count, plural, one {# correspondance} other {# correspondances}} · nouveaux emplacements trouvés : {existing, number} sur {checked, number}",
            "applyRewrite": "Réécrire les chemins",
            "applyRewriteConfirm": "Tous les chemins correspondants de la base de données seront réécrits. Une sauvegarde préalable est recommandée.",
            "applyRewriteCount": "Réécrire {count, plural, one {# chemin} other {# chemins}}",
            "applying": "Réécriture…",
            "applyFailed": "Échec de la réécriture des chemins",
            "applySucceeded": "{count, plural, one {# chemin réécrit} other {# chemins réécrits}}"
          }
        }
      },
      "changelog": {
        "title": "Journal des modifications"
      },
      "logs": {
        "title": "Journaux",
        "noLogs": "Aucune entrée de journal trouvée.",
        "searchLogs": "Rechercher dans les journaux...",
        "allLevels": "Tous niveaux",
        "wrapLines": "Activer ou désactiver le retour à la ligne",
        "highlighting": "Activer ou désactiver la coloration",
        "hideTime": "Masquer l’horodatage",
        "showTime": "Afficher l’horodatage",
        "lineCount": "{count, plural, one {# ligne} other {# lignes}}",
        "enableDebug": "Activer les journaux de débogage",
        "disableDebug": "Désactiver les journaux de débogage",
        "follow": "Suivre les nouvelles entrées",
        "scrollToBottom": "Aller tout en bas",
        "clearLogs": "Vider les journaux",
        "clearLogsConfirm": "Le fichier journal du jour sera vidé. Les nouvelles entrées continueront d’être écrites.",
        "logsCleared": "Journaux vidés",
        "copyLogs": "Copier les lignes affichées",
        "copied": "{count, plural, one {# ligne copiée} other {# lignes copiées}}",
        "copyFailed": "Impossible de copier dans le presse-papiers",
        "downloadLogs": "Télécharger le fichier journal de ce jour",
        "lightPane": "Afficher les journaux sur fond clair",
        "darkPane": "Afficher les journaux sur fond sombre",
        "today": "Aujourd’hui",
        "selectDate": "Jour du journal",
        "retention": "Conserver les journaux pendant",
        "days": "jours",
        "retentionDescription": "Les fichiers journaux plus anciens sont supprimés.",
        "diskUsage": "{size} sur le disque",
        "save": "Enregistrer",
        "retentionSaved": "Durée de conservation des journaux enregistrée",
        "retentionSaveFailed": "Échec de l’enregistrement de la durée de conservation"
      },
      "queue": {
        "title": "File de traitement",
        "pauseAll": "Tout mettre en pause",
        "resumeAll": "Tout reprendre",
        "jobTypes": {
          "bookTranscode": "Transcodage audio",
          "bookUpdateFiles": "Mise à jour des fichiers du livre"
        },
        "subtitle": "{count, plural, one {# livre en cours de traitement ou en attente} other {# livres en cours de traitement ou en attente}}.",
        "empty": "Aucun traitement en cours.",
        "finishedTitle": "Tâches terminées",
        "searchPlaceholder": "Rechercher par titre",
        "noFinished": "Aucune tâche terminée.",
        "previous": "Précédent",
        "next": "Suivant",
        "untitled": "Sans titre",
        "sortTitle": "Trier par",
        "sort": {
          "finishedAt": "Terminées récemment",
          "title": "Titre A–Z",
          "status": "Statut",
          "asc": "Croissant",
          "desc": "Décroissant"
        },
        "filtersTitle": "Filtrer par statut",
        "status": {
          "all": "Tous",
          "RUNNING": "En cours",
          "QUEUED": "En attente",
          "PAUSED": "En pause",
          "ERROR": "Erreur",
          "DONE": "Terminé",
          "CANCELED": "Annulé"
        },
        "detail": {
          "finished": "Terminé {time}",
          "runTime": "Durée : {duration}",
          "remaining": "reste {duration}"
        },
        "actions": {
          "reorder": "Déplacer {title}",
          "resume": "Reprendre la tâche",
          "pause": "Mettre la tâche en pause",
          "cancel": "Annuler la tâche",
          "alignmentReport": "Rapport d’alignement"
        },
        "toast": {
          "processing": "Traitement en cours",
          "paused": "En pause",
          "queued": "En attente",
          "openQueue": "Ouvrir la file d’attente",
          "openBook": "Ouvrir le livre",
          "cancelJob": "Annuler la tâche",
          "popOut": "Détacher",
          "moveToSidebar": "Déplacer vers la barre latérale",
          "pause": "Pause",
          "resume": "Reprendre",
          "moreActions": "Plus d’actions",
          "expand": "Développer",
          "minimize": "Réduire",
          "queuedSuffix": "+{count, number} en attente",
          "ready": "{title} est prêt",
          "open": "Ouvrir",
          "openReport": "Rapport",
          "grade": "Qualité {grade}",
          "sentences": "{percent, number} % des phrases",
          "audio": "{percent, number} % de l’audio",
          "skipped": "{count, plural, one {# chapitre ignoré} other {# chapitres ignorés}}",
          "toCheck": "{count, plural, one {# chapitre} other {# chapitres}} à vérifier",
          "notifyReadyTitle": "Livre prêt",
          "notifyReadyBody": "{title} : alignement terminé.",
          "notifyReadyBodyGraded": "{title} : alignement terminé, qualité {grade}.",
          "failed": "{title} : échec du traitement",
          "aBook": "Un livre"
        },
        "reorderHint": "Faites glisser un livre au-dessus de celui en cours pour le lancer ensuite. Le livre en cours retourne dans la file et reprendra là où il s’était arrêté.",
        "announce": {
          "instructions": "Appuyez sur la barre d’espace pour saisir un livre. Utilisez les flèches pour le déplacer dans la file, puis appuyez à nouveau sur la barre d’espace pour le déposer à sa nouvelle position. Appuyez sur Échap pour annuler. Placer un livre au-dessus de celui en cours le lance ensuite.",
          "lifted": "{title} saisi. Position {position, number} sur {total, number}.",
          "moved": "{title} est maintenant en position {position, number} sur {total, number}.",
          "dropped": "{title} déposé en position {position, number} sur {total, number}.",
          "canceled": "Déplacement annulé. {title} est revenu en position {position, number} sur {total, number}."
        }
      },
      "backups": {
        "title": "Données et sauvegardes",
        "databaseTitle": "Base de données",
        "databaseDescription": "Téléchargez un instantané de la base de données active ou enregistrez une sauvegarde sur le serveur.",
        "downloadDatabase": "Télécharger la base de données",
        "backUpNow": "Sauvegarder maintenant",
        "backingUp": "Sauvegarde en cours…",
        "backupCreated": "Sauvegarde créée",
        "backupFailed": "Échec de la création de la sauvegarde",
        "noBackups": "Aucune sauvegarde enregistrée pour l’instant.",
        "downloadBackup": "Télécharger la sauvegarde",
        "deleteBackup": "Supprimer la sauvegarde",
        "deleteBackupConfirm": "Ce fichier de sauvegarde sera définitivement supprimé.",
        "deleteFailed": "Échec de la suppression de la sauvegarde",
        "scheduleTitle": "Sauvegardes planifiées",
        "scheduleDescription": "Sauvegarde automatiquement la base de données à intervalles réguliers. Les anciennes sauvegardes planifiées sont supprimées ; les sauvegardes manuelles ne sont jamais touchées.",
        "enableScheduledBackups": "Activer les sauvegardes planifiées",
        "backupInterval": "Intervalle de sauvegarde (minutes)",
        "cronExpression": "Expression cron",
        "showAdvancedCron": "Utiliser plutôt une expression cron",
        "hideAdvancedCron": "Utiliser plutôt un intervalle simple",
        "retention": "Sauvegardes à conserver",
        "retentionDescription": "Au-delà de ce nombre, les sauvegardes planifiées les plus anciennes sont supprimées après chaque exécution.",
        "saveSchedule": "Enregistrer la planification",
        "saving": "Enregistrement…",
        "scheduleSaved": "Planification des sauvegardes enregistrée",
        "scheduleSaveFailed": "Échec de l’enregistrement de la planification",
        "developmentTitle": "Développement",
        "developmentDescription": "Téléchargez un zip contenant la base de données, les fichiers des derniers livres ajoutés et le dossier d’images, à utiliser avec une instance de développement.",
        "downloadDevDump": "Télécharger l’export de développement",
        "devDumpDialogTitle": "Télécharger l’export de développement",
        "devDumpDialogDescription": "Chargez le zip dans une copie de développement avec yarn dev:snapshot suivi de son chemin. Les livres dont les fichiers ne sont pas inclus seront marqués comme manquants lors de l’analyse au démarrage.",
        "devDumpBookCountLabel": "Nombre de livres",
        "devDumpBookCountHint": "La base de données de l’export contient toujours tous les livres ; ce réglage limite seulement ceux dont les fichiers sont inclus.",
        "devDumpDownload": "Télécharger",
        "cancel": "Annuler"
      }
    },
    "onThisPage": "Sur cette page"
  },
  "PreferencesPage": {
    "title": "Préférences",
    "settingsPage": "Paramètres",
    "savedSuccessfully": "Préférences enregistrées",
    "failedToSave": "Échec de l’enregistrement des préférences",
    "searchPreferences": "Rechercher...",
    "libraryDefault": {
      "setAsDefault": "Définir par défaut pour tout le monde",
      "isDefault": "Valeur par défaut actuelle",
      "isDefaultValue": "Valeur par défaut actuelle ({value})",
      "saved": "Enregistré par défaut pour tous les utilisateurs",
      "cleared": "Valeur par défaut supprimée pour tous les utilisateurs",
      "failed": "Impossible d’enregistrer la valeur par défaut",
      "clearDefault": "Supprimer la valeur par défaut pour tout le monde",
      "clearDefaultValue": "Supprimer la valeur par défaut pour tout le monde ({value})",
      "restoreDefault": "Rétablir la valeur par défaut",
      "restoreDefaultValue": "Rétablir la valeur par défaut ({value})",
      "locked": "Défini dans la configuration",
      "lockedHint": "Cette valeur par défaut est gérée par le fichier de configuration du serveur et ne peut pas être modifiée ici."
    },
    "sidebar": {
      "user": "Compte",
      "preferences": "Personnalisation",
      "noMatches": "Aucun résultat"
    },
    "tabs": {
      "profile": {
        "title": "Profil",
        "sections": {
          "details": {
            "title": "Informations du compte",
            "description": "Gérez les informations de votre compte.",
            "username": "Nom d’utilisateur",
            "email": "E-mail",
            "name": "Nom",
            "changePassword": "Changer le mot de passe",
            "addPassword": "Ajouter un mot de passe",
            "save": "Enregistrer le profil",
            "savedSuccessfully": "Profil enregistré",
            "failedToSave": "Échec de l’enregistrement du profil",
            "usernameTaken": "Ce nom d’utilisateur est déjà pris",
            "emailTaken": "Cette adresse e-mail appartient à un autre compte"
          },
          "linkedAccounts": {
            "title": "Comptes liés",
            "description": "Gérez vos comptes OAuth liés.",
            "unlink": "Dissocier",
            "linkWith": "Associer à {provider}",
            "accountUnlinked": "Compte dissocié",
            "failedToUnlink": "Échec de la dissociation du compte"
          }
        }
      },
      "devices": {
        "title": "Appareils et jetons",
        "sections": {
          "pairDevice": {
            "title": "Autres appareils",
            "description": "Connectez-vous à l’application Storyteller sur un autre appareil avec un QR code.",
            "action": "Associer un appareil"
          },
          "kindle": {
            "title": "Envoyer vers Kindle",
            "description": "Storyteller peut envoyer directement vos ebooks par e-mail à votre Kindle. Nécessite un expéditeur approuvé dans votre compte Amazon.",
            "label": "Adresses e-mail Kindle",
            "namePlaceholder": "Nom (p. ex. Paperwhite)",
            "emailPlaceholder": "nom@kindle.com",
            "add": "Ajouter une adresse",
            "remove": "Supprimer l’adresse",
            "default": "Adresse par défaut",
            "setDefault": "Définir par défaut",
            "senderLabel": "Expéditeur approuvé",
            "senderHint": "Ajoutez cette adresse aux expéditeurs approuvés de votre compte Amazon, dans les paramètres des documents personnels.",
            "notConfigured": "Un administrateur doit configurer l’envoi d’e-mails sur ce serveur pour activer l’envoi vers Kindle."
          },
          "apiTokens": {
            "title": "Jetons d’API",
            "description": "Utilisez un jeton à la place de votre mot de passe dans les applications OPDS, les scripts et d’autres applications.",
            "create": "Créer un jeton",
            "createTitle": "Nouveau jeton d’API",
            "name": "Nom",
            "namePlaceholder": "Kobo, Readest, script de sauvegarde",
            "nameRequired": "Donnez un nom au jeton",
            "access": {
              "reading": {
                "title": "Lecture",
                "description": "Parcourir la bibliothèque, télécharger des livres et synchroniser la progression. Fonctionne dans les applications OPDS."
              },
              "full": {
                "title": "Accès complet",
                "description": "Peut faire tout ce que votre compte permet, sauf modifier votre mode de connexion ou gérer les jetons."
              }
            },
            "createdTitle": "Jeton créé",
            "createdDescription": "Copiez-le maintenant. Vous ne pourrez plus le revoir.",
            "copy": "Copier",
            "copied": "Jeton copié",
            "done": "Terminé",
            "failedToCreate": "Échec de la création du jeton",
            "expiration": {
              "label": "Expiration",
              "7d": "7 jours",
              "30d": "30 jours",
              "90d": "90 jours",
              "1y": "1 an",
              "never": "Sans expiration"
            },
            "lastUsed": "Dernière utilisation {when}",
            "neverUsed": "Jamais utilisé",
            "expires": "Expire {when}",
            "expiresUnlessUsed": "Expire {when} sauf utilisation",
            "expired": "A expiré {when}",
            "neverExpires": "N’expire jamais",
            "revoke": "Révoquer",
            "revokeTitle": "Révoquer {name} ?",
            "revokeDescription": "Tout ce qui utilise ce jeton sera déconnecté.",
            "revoked": "Jeton révoqué",
            "failedToRevoke": "Échec de la révocation du jeton"
          }
        }
      },
      "general": {
        "title": "Général",
        "sections": {
          "language": {
            "title": "Langue",
            "label": "Langue",
            "systemDefault": "Langue du système"
          },
          "view": {
            "title": "Affichage par défaut",
            "description": "Présentation par défaut de votre bibliothèque.",
            "label": "Affichage",
            "hint": "Les affichages liste et tableau arrivent bientôt.",
            "kinds": {
              "grid": "Grille",
              "list": "Liste",
              "table": "Tableau"
            }
          }
        }
      },
      "appearance": {
        "title": "Apparence",
        "sections": {
          "accent": {
            "title": "Accent et habillage",
            "label": "Couleur d’accent",
            "hint": "S’applique aux boutons, aux éléments mis en évidence et à la barre latérale.",
            "useDefault": "Utiliser la couleur par défaut",
            "custom": "Couleur personnalisée",
            "shell": {
              "label": "Habillage",
              "hint": "Barre latérale claire ou sombre",
              "lightOnly": "Mode clair uniquement",
              "options": {
                "paper": "Papier",
                "spine": "Reliure"
              }
            }
          },
          "colorfulness": {
            "title": "Intensité des couleurs",
            "label": "Niveau de couleur",
            "levels": {
              "full": "Complet",
              "minimal": "Minimal"
            }
          },
          "motion": {
            "title": "Animations",
            "label": "Animations de mise en page",
            "hint": "Si désactivé, les panneaux se mettent en place instantanément.",
            "panelLabel": "Ouvrir le panneau de détails en glissant",
            "panelHint": "Si désactivé, le panneau apparaît instantanément en pleine largeur.",
            "panelTip": "Le redimensionnement du panneau par son bord reste animé."
          }
        }
      },
      "books": {
        "title": "Livres",
        "sections": {
          "gridDisplay": {
            "title": "Affichage en grille",
            "coverLabel": "Affichage des couvertures",
            "coverOptions": {
              "auto": "Les deux couvertures",
              "ebook": "Ebook uniquement",
              "audiobook": "Livre audio uniquement"
            },
            "alignmentLabel": "Style de double couverture",
            "alignmentOptions": {
              "auto": "Inclinée si non synchronisé",
              "straight": "Toujours droite"
            },
            "sizeLabel": "Taille des cartes",
            "sizeHint": "Plus elles sont petites, plus une ligne contient de livres.",
            "sizeOptions": {
              "smallest": "Minimale",
              "small": "Petite",
              "medium": "Moyenne",
              "large": "Grande",
              "largest": "Maximale"
            },
            "fitLabel": "Couvertures aux proportions inhabituelles",
            "fitOptions": {
              "true-size": "Taille réelle",
              "stretch": "Étirer",
              "cover": "Zoomer pour remplir",
              "contain": "Ajuster avec un fond"
            },
            "fitTip": "La taille réelle conserve les proportions de l’illustration : elle n’est donc disponible que si les couvertures sont à l’intérieur de la carte."
          },
          "opening": {
            "title": "Ouverture des livres",
            "label": "Ouvrir les livres dans",
            "hint": "La page complète du livre reste toujours à un clic.",
            "options": {
              "panel": "Panneau latéral",
              "page": "Page du livre"
            },
            "tip": "Dans les affichages grille et liste de la bibliothèque, un clic ouvre toujours le panneau latéral."
          },
          "detail": {
            "title": "Affichage des détails",
            "display": {
              "label": "Affichage du livre",
              "hint": "La couverture à plat reprend le choix de couverture de votre grille.",
              "options": {
                "3d": "Livre 3D",
                "cover": "Couverture à plat"
              }
            },
            "view": {
              "hint": "Cliquez sur le livre pour changer l’angle de départ.",
              "label": "Vue",
              "options": {
                "cover": "Couverture",
                "spine": "Dos",
                "pages": "Tranche",
                "back": "Quatrième de couverture",
                "hover": "Survol"
              }
            }
          },
          "ratingIcon": {
            "title": "Icône de notation",
            "label": "Icône",
            "options": {
              "star": "Étoiles",
              "heart": "Cœurs"
            }
          },
          "ratingDimensions": {
            "title": "Critères de notation",
            "label": "Critères",
            "hint": "Chaque livre peut être noté de 0 à 5 sur chaque critère. La moyenne de ces notes devient sa note globale.",
            "add": "Ajouter un critère",
            "placeholder": "Nom du critère",
            "remove": "Supprimer le critère",
            "customize": "Personnaliser",
            "example": "Exemple",
            "preview": "Aperçu"
          },
          "ratings": {
            "title": "Notes"
          },
          "defaultStatus": {
            "title": "Statut par défaut",
            "label": "Statut par défaut des nouveaux livres",
            "useLibraryDefault": "Utiliser la valeur par défaut de la bibliothèque"
          }
        }
      }
    }
  },
  "AppSidebar": {
    "openNavigation": "Ouvrir la navigation",
    "create": "Créer",
    "home": "Accueil",
    "books": "Livres",
    "alignmentQuality": "Rapports d’alignement",
    "allBooks": "Tous les livres",
    "collections": "Collections",
    "allCollections": "Toutes les collections",
    "series": "Séries",
    "library": "Bibliothèque",
    "search": "Rechercher",
    "settings": "Paramètres",
    "customize": "Personnaliser la barre latérale",
    "documentation": "Documentation",
    "account": "Compte et préférences",
    "logout": "Se déconnecter",
    "theme": "Thème",
    "light": "Clair",
    "dark": "Sombre",
    "toggleTheme": "Changer de thème",
    "system": "Thème du système",
    "language": "Langue",
    "localeChanger": {
      "en": "Anglais",
      "fr": "Français",
      "nl": "Néerlandais"
    },
    "switchToNew": "Essayer la nouvelle interface",
    "hideCollections": "Masquer toutes les collections",
    "hideShelves": "Masquer toutes les étagères",
    "createNewCollection": "Créer une collection",
    "createNewShelf": "Créer une étagère",
    "editItem": "Modifier",
    "removeFromSidebar": "Retirer de la barre latérale",
    "seeAllCollections": "Voir toutes les collections",
    "seeAllShelves": "Voir toutes les étagères"
  },
  "CommandPalette": {
    "searchPlaceholder": "Rechercher ou lancer une commande...",
    "empty": "Aucun résultat",
    "createCollection": "Créer une collection",
    "createShelf": "Créer une étagère",
    "organizeHome": "Organiser l’accueil",
    "continueReading": "Reprendre « {title} »",
    "switchToList": "Passer à l’affichage en liste",
    "switchToGrid": "Passer à l’affichage en grille",
    "bookContext": "Livre · {title}",
    "sectionActions": "Actions",
    "sectionCommands": "Commandes",
    "sectionGoto": "Aller à",
    "sectionBooks": "Livres",
    "sectionSeries": "Séries",
    "sectionCollections": "Collections",
    "sectionShelves": "Étagères",
    "sectionRecent": "Reprendre",
    "createShelfNamed": "Créer l’étagère « {name} »",
    "createCollectionNamed": "Créer la collection « {name} »",
    "hintOpen": "Ouvrir",
    "hintOpenPage": "Ouvrir la page",
    "hintOpenPanel": "Ouvrir le panneau",
    "hintClose": "Fermer"
  },
  "SidebarManager": {
    "add": "Ajouter",
    "customize": "Personnaliser la barre latérale",
    "title": "Modifier la barre latérale",
    "description": "Réorganisez les éléments, masquez ce que vous n’utilisez pas et ajoutez des collections ou des étagères.",
    "available": "Ajouter à la barre latérale",
    "addGroup": "Nouvelle section",
    "newSection": "Nouvelle section",
    "removeSection": "Supprimer la section",
    "hideFromSidebar": "Masquer de la barre latérale",
    "showInSidebar": "Afficher dans la barre latérale",
    "editItem": "Modifier",
    "hidden": "Éléments masqués",
    "hiddenEmpty": "Faites glisser des éléments ici pour les masquer",
    "collection": "Collection",
    "shelf": "Étagère",
    "createShelf": "Nouvelle étagère",
    "customizeHome": "Personnaliser la page d’accueil",
    "moveSection": "Déplacer la section",
    "hideSection": "Masquer la section",
    "showSection": "Afficher la section",
    "hiddenSections": "Sections masquées"
  },
  "BookDetailsPage": {
    "bookNotFound": "Livre introuvable",
    "noDescriptionAvailable": "Aucune description disponible",
    "coverColors": {
      "title": "Couleurs de couverture",
      "primary": "Principale",
      "secondary": "Secondaire",
      "reset": "Reprendre les couleurs de la couverture",
      "resetHint": "Abandonner la personnalisation et reprendre les deux couleurs de la couverture",
      "pickFromCover": "Prélever une couleur n’importe où à l’écran",
      "formats": {
        "ebook": "Depuis la couverture de l’ebook",
        "audiobook": "Depuis la couverture du livre audio",
        "readaloud": "Depuis la couverture du livre audio-texte"
      }
    },
    "cover": {
      "edit": "Modifier la couverture",
      "uploadEbook": "Téléverser une couverture d’ebook",
      "uploadAudiobook": "Téléverser une couverture de livre audio",
      "setDefaultPosition": "Définir comme position par défaut",
      "savedDefaultPosition": "Position par défaut enregistrée",
      "resize": "Faites glisser pour redimensionner la couverture, double-cliquez pour réinitialiser",
      "oddShapeWarning": "Cette image mesure {width} × {height}, des proportions trop éloignées d’une couverture normale pour être affichées correctement. Elle sera rognée ou encadrée de bandes partout où elle apparaît."
    },
    "narratedBy": "lu par",
    "writtenBy": "par",
    "addAuthor": "Ajouter un auteur...",
    "addNarrator": "Ajouter un narrateur...",
    "invalidLanguageCode": "Code de langue inconnu",
    "deleteBook": "Supprimer le livre",
    "editing": "Modification en cours…",
    "saveFailed": "Échec de l’enregistrement des modifications",
    "more": "+ {count, plural, one {# autre} other {# autres}}",
    "review": {
      "title": "Ma note et mon avis",
      "addReview": "Ajouter un avis",
      "yourRating": "Votre note",
      "yourReview": "Votre avis",
      "reviewPlaceholder": "Qu’avez-vous pensé de ce livre ?",
      "clear": "Effacer",
      "ratePlaceholder": "Noter",
      "addAdvanced": "Ajouter une note multicritère",
      "removeAdvanced": "Supprimer la note multicritère",
      "avg": "Moy.",
      "useAverage": "utiliser la moyenne",
      "revertManual": "Revenir à {rating}",
      "overrideTitle": "Remplacer la note multicritère ?",
      "overrideDescription": "Noter manuellement remplace votre note multicritère par une valeur unique.",
      "overrideConfirm": "Remplacer",
      "apply": "Appliquer",
      "adjustScores": "Ajuster les notes",
      "addDimension": "Ajouter {label}",
      "removeDimension": "Supprimer {label}",
      "refreshRatings": "Actualiser les notes",
      "editRatings": "Modifier les notes",
      "removeRating": "Supprimer la note {source}"
    },
    "scan": {
      "title": "Analyser",
      "scanning": "Analyse en cours...",
      "cancelScan": "Annuler l’analyse",
      "scanningComplete": "Analyse terminée",
      "scanningFailed": "Échec de l’analyse"
    },
    "downloads": {
      "download": "Télécharger",
      "downloadReadaloud": "Télécharger le livre audio-texte",
      "downloadEbook": "Télécharger l’ebook",
      "downloadAudiobook": "Télécharger le livre audio"
    },
    "series": {
      "notInAnySeries": "Dans aucune série",
      "seachOrCreateSeries": "Rechercher ou créer une série...",
      "addToSeriesTitle": "Ajouter à une série",
      "addToSeriesDescription": "Définissez la position de ce livre dans {series}.",
      "position": "Position",
      "positionPlaceholder": "p. ex. 1",
      "positionHint": "Laissez vide pour ajouter sans position.",
      "editPositionTitle": "Modifier la position",
      "editPositionDescription": "Modifiez la position de ce livre dans {series}."
    },
    "collections": {
      "notInAnyCollections": "Dans aucune collection",
      "seachOrCreateCollection": "Rechercher ou créer une collection..."
    },
    "tags": {
      "notInAnyTags": "Aucune étiquette",
      "seachOrCreateTag": "Rechercher ou créer une étiquette..."
    },
    "fileInformation": {
      "addFile": "Nouveau fichier",
      "importFromServer": "Importer depuis le serveur",
      "upload": "Téléverser",
      "readaloud": "Livre audio-texte",
      "ebook": "Ebook",
      "audiobook": "Livre audio",
      "title": "Fichiers",
      "assetFolder": "Dossier de ressources",
      "editAssetFolder": "Modifier le dossier de ressources",
      "editAssetFolderDescription": "Modifiez le nom du dossier de ressources interne de ce livre. Les fichiers seront déplacés vers le nouvel emplacement.",
      "assetFolderLabel": "Nom du dossier",
      "conflictOwnedByOther": "Ce nom de dossier est déjà utilisé par « {title} ».",
      "conflictFilesExist": "Le dossier cible contient déjà des fichiers. Choisissez lesquels conserver pour chaque format.",
      "keepCurrent": "Conserver l’actuel",
      "keepTarget": "Conserver celui du dossier cible",
      "assetFolderUpdated": "Dossier de ressources mis à jour",
      "assetFolderBusy": "Ce livre est en cours de traitement. Réessayez une fois le traitement terminé."
    },
    "alignment": {
      "title": "Alignement",
      "queued": "En attente d’alignement",
      "aligned": "Aligné",
      "processing": "Traitement en cours",
      "error": "Échec du traitement",
      "stopped": "Traitement arrêté",
      "unprocessed": "Non traité",
      "retry": "Réessayer",
      "createReadaloud": "Créer le livre audio-texte",
      "lastAligned": "Dernier alignement",
      "alignedIn": "Durée de l’alignement",
      "estimatedRemaining": "Reste {duration}",
      "transcriptionEngine": "Moteur d’alignement",
      "storytellerVersion": "Version de Storyteller"
    },
    "identifiers": {
      "title": "Identifiants",
      "edit": "Modifier les identifiants",
      "editDescription": "Gérez les identifiants associés à ce format : {format}.",
      "type": "Type",
      "value": "Valeur",
      "add": "Ajouter un identifiant",
      "newType": "Nouveau type…",
      "newTypeName": "Nom du nouveau type",
      "invalidValue": "Ne semble pas être un {name} valide",
      "empty": "Aucun identifiant",
      "copied": "Copié",
      "copyValue": "Copier la valeur",
      "openLink": "Ouvrir le lien"
    },
    "addContributor": "Ajouter un contributeur",
    "moreByAuthor": "Du même auteur : {name}",
    "moreInSeries": "Autres livres de la série {name}",
    "customize": {
      "action": "Personnaliser les sections",
      "title": "Personnaliser les sections",
      "description": "Réorganisez les sections de cette page ou masquez celles que vous n’utilisez pas.",
      "hidden": "Sections masquées",
      "hiddenEmpty": "Faites glisser des sections ici pour les masquer",
      "reset": "Rétablir les valeurs par défaut",
      "hide": "Masquer la section",
      "show": "Afficher la section",
      "move": "Déplacer la section",
      "moreByAuthor": "Du même auteur",
      "moreInSeries": "De la même série"
    },
    "unsavedChanges": {
      "title": "Vous avez des modifications non enregistrées",
      "description": "Enregistrez-les ou abandonnez-les avant de quitter ce livre."
    },
    "metadataImport": {
      "open": "Importer des métadonnées",
      "title": "Importer des métadonnées",
      "region": "Boutique Audible",
      "field": "Champ",
      "none": "Vide",
      "expand": "Afficher plus",
      "collapse": "Afficher moins",
      "rating": "Note",
      "narratedBy": "Lu par {narrators}",
      "toggleEditions": "Afficher les éditions",
      "noEditions": "Aucune édition",
      "anyEdition": "N’importe quelle édition",
      "confidence": {
        "certain": "Correspondance certaine",
        "high": "Correspondance forte",
        "medium": "Correspondance possible",
        "low": "Correspondance faible"
      },
      "noResults": "Aucun résultat",
      "changeCount": "{count, plural, =0 {Aucun champ ne sera modifié} one {# champ sera modifié} other {# champs seront modifiés}}",
      "scopes": {
        "book": "Livre",
        "ebook": "Ebook",
        "audiobook": "Livre audio",
        "readaloud": "Livre audio-texte"
      },
      "step": "{index, number} sur {count, number}",
      "skip": "Passer",
      "regionTip": "Audnexus recherche les livres dans une seule boutique Audible à la fois. Les titres, narrateurs et dates de sortie peuvent varier d’une boutique à l’autre : choisissez celle où ce livre audio est vendu.",
      "selectAllFrom": "Tout sélectionner depuis {source}",
      "result": "Résultat",
      "undoAll": "Annuler toutes les modifications",
      "undo": "Annuler",
      "was": "Avant : {value}",
      "wasEmpty": "Était vide",
      "from": "Depuis {source}",
      "edited": "Modifié par vous",
      "editValue": "Cliquer pour modifier",
      "removeValue": "Retirer {value}",
      "restore": "Rétablir",
      "hideResults": "Masquer les résultats de recherche",
      "showResults": "Afficher les résultats de recherche",
      "seriesPosition": "Position dans la série",
      "applied": "Modifications appliquées",
      "applyFailed": "Échec de l’application. Réessayez.",
      "applyAndNext": "Appliquer et continuer"
    },
    "coverImport": {
      "open": "Rechercher des couvertures",
      "refresh": "Relancer la recherche",
      "textSide": "Couverture du livre",
      "audioSide": "Couverture du livre audio",
      "currentCover": "Couverture actuelle",
      "noCandidates": "Aucune couverture trouvée",
      "preview": "Ouvrir en taille réelle",
      "selectedCount": "{count, plural, =0 {Aucune couverture sélectionnée} one {# couverture sélectionnée} other {# couvertures sélectionnées}}",
      "failed": "La couverture n’a pas pu être appliquée. Réessayez.",
      "noCover": "Pas encore de couverture",
      "keepCurrent": "Conserver la couverture actuelle",
      "keepNone": "Effacer la sélection",
      "applied": "Couvertures mises à jour"
    },
    "metadataProviders": {
      "unavailableTitle": "L’import de métadonnées n’est pas disponible",
      "unavailableDescription": "Ce serveur n’a pas pu charger le module de métadonnées.",
      "noToken": "Hardcover nécessite un jeton d’API. <link>Ajoutez-en un dans les paramètres</link>.",
      "tokenRejected": "Hardcover a refusé le jeton enregistré. Mettez-le à jour dans les paramètres.",
      "rateLimited": "{provider} reçoit trop de requêtes. Attendez une minute, puis relancez la recherche.",
      "searchFailed": "La recherche sur {provider} a échoué. Réessayez dans un instant."
    },
    "importDialog": {
      "metadata": "Métadonnées",
      "covers": "Couvertures",
      "metadataTitle": "Importer des métadonnées",
      "coversTitle": "Importer des couvertures",
      "experimental": "Expérimental ! Susceptible de changer prochainement",
      "searchPlaceholder": "Titre et auteur"
    }
  },
  "Common": {
    "Nouns": {
      "ebook": "{count, plural, one {Ebook} other {Ebooks}}",
      "audiobook": "{count, plural, one {Livre audio} other {Livres audio}}",
      "readaloud": "{count, plural, one {Livre audio-texte} other {Livres audio-texte}}",
      "book": "{count, plural, one {Livre} other {Livres}}",
      "chapter": "{count, plural, one {Chapitre} other {Chapitres}}",
      "sentence": "{count, plural, one {Phrase} other {Phrases}}",
      "note": "{count, plural, one {Annotation} other {Annotations}}",
      "transcription": "{count, plural, one {Transcription} other {Transcriptions}}",
      "transcript": "{count, plural, one {Transcription} other {Transcriptions}}",
      "author": "{count, plural, one {Auteur} other {Auteurs}}",
      "narrator": "{count, plural, one {Narrateur} other {Narrateurs}}",
      "creator": "{count, plural, one {Contributeur} other {Contributeurs}}",
      "series": "{count, plural, one {Série} other {Séries}}",
      "tag": "{count, plural, one {Étiquette} other {Étiquettes}}",
      "collection": "{count, plural, one {Collection} other {Collections}}",
      "shelf": "{count, plural, one {Étagère} other {Étagères}}",
      "file": "{count, plural, one {Fichier} other {Fichiers}}"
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
      "save": "Enregistrer",
      "cancel": "Annuler",
      "edit": "Modifier",
      "delete": "Supprimer",
      "add": "Ajouter",
      "create": "Créer",
      "back": "Retour",
      "home": "Accueil",
      "scan": "Analyser",
      "upload": "Téléverser",
      "merge": "Fusionner",
      "import": "Importer",
      "replace": "Remplacer",
      "done": "Terminé",
      "discard": "Abandonner",
      "reset": "Réinitialiser",
      "remove": "Retirer",
      "search": "Rechercher",
      "select": "Sélectionner",
      "deselect": "Désélectionner",
      "confirm": "Confirmer",
      "selectFolder": "Sélectionner un dossier",
      "download": "Télécharger",
      "resetToDefaults": "Rétablir les valeurs par défaut",
      "none": "Aucun",
      "showMore": "Afficher plus",
      "showLess": "Afficher moins",
      "apply": "Appliquer",
      "close": "Fermer"
    },
    "states": {
      "saving": "Enregistrement...",
      "deleting": "Suppression...",
      "creating": "Création...",
      "loading": "Chargement...",
      "processing": "Traitement en cours"
    },
    "fields": {
      "label": {
        "title": "Titre",
        "authors": "Auteurs",
        "createdAt": "Date d’ajout",
        "updatedAt": "Dernière mise à jour",
        "publicationDate": "Date de publication",
        "releaseDate": "Date de sortie",
        "userRating": "Ma note",
        "pageCount": "Nombre de pages",
        "duration": "Durée",
        "fileSize": "Taille du fichier",
        "language": "Langue",
        "alignmentConfidence": "Confiance de l’alignement",
        "alignmentGrade": "Qualité de l’alignement",
        "alignmentPreviousGrade": "Qualité de l’alignement précédent",
        "alignmentSentenceCoverage": "Couverture des phrases (%)",
        "alignmentAudioCoverage": "Couverture de l’audio (%)",
        "alignedAt": "Date d’alignement",
        "alignedWith": "Moteur d’alignement",
        "alignedByStorytellerVersion": "Version de l’aligneur",
        "lastRead": "Dernière lecture",
        "readingPosition": "Progression de lecture",
        "seriesPosition": "Position dans la série",
        "subtitle": "Sous-titre",
        "description": "Description",
        "status": "Statut",
        "tags": "Étiquettes",
        "collections": "Collections",
        "series": "Séries",
        "creators": "Autres contributeurs",
        "identifiers": "Identifiants",
        "format": "Format",
        "review": "Mon avis",
        "search": "Recherche (tous les champs)",
        "narrators": "Narrateurs",
        "translators": "Traducteurs",
        "alignment": "Alignement"
      },
      "options": {
        "format": {
          "ebook": "Avec ebook",
          "audiobook": "Avec livre audio",
          "readaloud": "Avec livre audio-texte",
          "ebook-only": "Ebook uniquement",
          "audiobook-only": "Livre audio uniquement",
          "readaloud-only": "Livre audio-texte uniquement",
          "missing-readaloud": "Livre audio-texte manquant",
          "missing-files": "Fichiers manquants",
          "no-media": "Aucun média"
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
        "title": "Titre",
        "authors": "Auteurs",
        "createdAt": "Ajouté",
        "updatedAt": "Mis à jour",
        "publicationDate": "Année",
        "releaseDate": "Sortie",
        "userRating": "Note",
        "pageCount": "Pages",
        "duration": "Durée",
        "fileSize": "Taille",
        "language": "Langue",
        "alignmentConfidence": "Confiance",
        "alignmentGrade": "Qualité",
        "alignmentPreviousGrade": "Qualité préc.",
        "alignmentSentenceCoverage": "Phrases",
        "alignmentAudioCoverage": "Audio",
        "alignedAt": "Aligné",
        "lastRead": "Lu",
        "readingPosition": "Progression",
        "seriesPosition": "Pos.",
        "narrators": "Narrateurs",
        "translators": "Traducteurs",
        "creators": "Contributeurs",
        "alignedWith": "Moteur",
        "alignedByStorytellerVersion": "Version"
      },
      "retired": {
        "alignmentScore": "Score d’alignement",
        "alignmentMissingSentences": "Phrases manquantes",
        "alignmentMutedChapters": "Chapitres muets"
      }
    },
    "empty": {
      "noItemsFound": "Aucun élément trouvé",
      "noResults": "Aucun résultat",
      "noCollections": "Aucune collection",
      "noSeries": "Aucune série",
      "noTags": "Aucune étiquette"
    },
    "importMode": {
      "reference": "Référencer sur place",
      "copy": "Copier dans la bibliothèque",
      "move": "Déplacer dans la bibliothèque",
      "hardlink": "Lien physique"
    },
    "metadataBehavior": {
      "merge": "Fusionner avec l’existant",
      "keep": "Conserver l’existant",
      "overwrite": "Remplacer par celles du nouveau fichier"
    },
    "selectedCount": "<em>Sélection :</em> {count, number}",
    "outOf": "{count, number} sur {total, number}",
    "units": {
      "pages": "{count, plural, one {# page} other {# pages}}",
      "pagesShort": "{count, number} p."
    }
  },
  "Labels": {
    "bookDetails": "Détails du livre",
    "narrators": "Narrateurs",
    "otherContributors": "Autres contributeurs",
    "downloads": "Téléchargements",
    "fileInformation": "Informations sur les fichiers",
    "folder": "Dossier",
    "selected": {
      "withInput": "Sélection : {input}",
      "plain": "Sélectionné"
    },
    "importMode": {
      "modeDefault": "Par défaut",
      "modeReference": "Référencer sur place",
      "modeReferenceHint": "Les fichiers restent où ils sont",
      "modeCopy": "Copier dans la bibliothèque",
      "modeCopyHint": "Une copie est placée dans la bibliothèque",
      "modeMove": "Déplacer dans la bibliothèque",
      "modeMoveHint": "Les fichiers sont déplacés dans la bibliothèque",
      "modeHardlink": "Lien physique",
      "modeHardlinkHint": "Un lien physique est créé dans la bibliothèque"
    },
    "metadata": {
      "fieldTitle": "Titre",
      "fieldSubtitle": "Sous-titre",
      "fieldDescription": "Description",
      "fieldLanguage": "Langue",
      "fieldPublicationDate": "Date de publication",
      "fieldCover": "Couverture",
      "fieldAuthors": "Auteurs",
      "fieldNarrators": "Narrateurs",
      "fieldCreators": "Autres contributeurs",
      "fieldSeries": "Séries",
      "fieldTags": "Étiquettes",
      "modeDefault": "Par défaut",
      "modeSkip": "Ignorer",
      "modeMerge": "Fusionner",
      "modeAlways": "Toujours remplacer",
      "modeCustom": "Personnalisé",
      "showAdvancedOverrides": "Afficher les réglages par champ",
      "showSimpleOverrides": "Utiliser un seul réglage pour tous les champs",
      "fieldIdentifiers": "Identifiants"
    },
    "create": {
      "withInput": "Créer {input}"
    },
    "delete": {
      "withInput": "Retirer {input}"
    },
    "update": {
      "withInput": "Mettre à jour {input}",
      "plain": "Mettre à jour"
    },
    "edit": {
      "withInput": "Modifier {input}"
    },
    "add": {
      "withInput": "Ajouter {input}"
    },
    "dateUpdated": "Date de mise à jour",
    "missing": "Manquant",
    "epub2Strategy": {
      "strategyDefault": "Utiliser la valeur par défaut",
      "strategyBackupAndConvert": "Sauvegarder et renommer",
      "strategyConvertAlongside": "Convertir et renommer",
      "strategyReplace": "Remplacer sur place",
      "strategySkip": "Ignorer",
      "previewBefore": "Avant",
      "previewAfter": "Après",
      "previewEpub2": "EPUB 2",
      "previewConverted": "EPUB 3, importé",
      "previewBackupKept": "EPUB 2, sauvegardé",
      "previewOriginalKept": "EPUB 2, laissé intact",
      "previewNotImported": "EPUB 2, non importé"
    },
    "audioStrategy": {
      "strategyDefault": "Utiliser la valeur par défaut",
      "strategyBackupAndConvert": "Sauvegarder et renommer",
      "strategyConvertAlongside": "Transcoder et renommer",
      "strategyReplace": "Transcoder sur place",
      "strategySkip": "Ignorer",
      "previewBefore": "Avant",
      "previewAfter": "Après",
      "previewOriginal": "Audio d’origine",
      "previewConverted": "Transcodé, importé",
      "previewBackupKept": "Original, sauvegardé et masqué",
      "previewOriginalKept": "Original, laissé intact",
      "previewNotTranscoded": "Importé tel quel"
    },
    "commonRoles": "Rôles courants",
    "allRoles": "Tous les rôles",
    "moreInfo": "Plus d’informations"
  },
  "UploadDialog": {
    "metadataBehavior": "Gestion des métadonnées",
    "failedFiles": "{count, plural, one {# fichier n’a pas pu être téléversé} other {# fichiers n’ont pas pu être téléversés}}, traiter quand même le reste",
    "uploadFormat": "Téléverser {format, select, ebook {l’ebook} audiobook {le livre audio} readaloud {le livre audio-texte} other {{format}}}",
    "uploadReplacementFormat": "Remplacer {format, select, ebook {l’ebook existant} audiobook {le livre audio existant} readaloud {le livre audio-texte existant} other {{format}}}",
    "audioDescription": "Téléversez des fichiers audio depuis votre appareil.",
    "audioReplaceDescription": "Téléversez des fichiers audio depuis votre appareil. Les pistes existantes seront remplacées.",
    "ebookDescription": "",
    "add": "ajouter",
    "replace": "remplacer",
    "audioHint": "Fichiers audio (mp3, m4a, m4b…)",
    "ebookHint": ".epub",
    "uploadBookTitle": "Téléverser un livre",
    "uploadBookDescription": "Téléversez un fichier EPUB ou des fichiers audio pour créer un nouveau livre.",
    "uploadBookHint": "EPUB, M4B, MP3 ou autres fichiers audio",
    "zoneEbook": "Déposez un EPUB ici ou cliquez pour parcourir",
    "zoneEbookHint": "Un fichier EPUB",
    "zoneAudio": "Déposez des fichiers audio ici ou cliquez pour parcourir",
    "zoneAudioHint": "M4B, MP3 ou autres fichiers audio, ou une archive zip",
    "bookUploaded": "Livre téléversé",
    "uploadAnother": "Téléverser un autre livre",
    "formatLabel": "Format",
    "formatReplaces": "Remplace l’actuel",
    "formatNew": "Nouveau"
  },
  "FileDrop": {
    "newBook": "Nouveau livre",
    "newBookHint": "Un EPUB, des fichiers audio, ou les deux",
    "newBookInCollection": "Ajouté à cette collection",
    "addToBook": "Ajouter à « {title} »",
    "addToBookHint": "Un EPUB ou un ou plusieurs fichiers audio.",
    "addToBookHintFolder": "Un EPUB ou un dossier de fichiers audio.",
    "unsupportedFiles": "Déposez un EPUB ou un ensemble de fichiers audio sur le livre",
    "unsupportedPaths": "Déposez un EPUB ou un dossier de fichiers audio sur le livre",
    "replaceFailed": "Impossible d’ajouter le fichier déposé à ce livre",
    "addConfirm": "Ajouter",
    "replaceConfirm": "Remplacer"
  },
  "ImportFromServerDialog": {
    "importMode": "Mode d’import",
    "importModeHardlink": "Lien physique dans la bibliothèque",
    "metadataBehavior": "Gestion des métadonnées",
    "selected": "Sélectionné",
    "importFormatTitle": "Importer {format, select, ebook {l’ebook} audiobook {le livre audio} readaloud {le livre audio-texte} other {{format}}} depuis le serveur",
    "replaceFormatTitle": "Remplacer {format, select, ebook {l’ebook} audiobook {le livre audio} readaloud {le livre audio-texte} other {{format}}} depuis le serveur",
    "audioDescription": "Choisissez un dossier de fichiers audio, ou un fichier pour utiliser son dossier parent.",
    "ebookDescription": "Choisissez un .epub sur le serveur.",
    "useThisDirectory": "Utiliser ce dossier",
    "replaceWarning": "Le remplacement supprimera les fichiers actuels {format, select, ebook {de l’ebook} audiobook {du livre audio} readaloud {du livre audio-texte} other {({format})}} du dossier de ressources de ce livre avant d’importer la nouvelle source.",
    "insideAssetDirWarning": "Le chemin sélectionné se trouve dans le dossier de ressources de ce livre. Le remplacement supprimerait la source avant de la lire. Choisissez un chemin en dehors de la bibliothèque.",
    "errorPickFile": "Choisissez un fichier ou un dossier",
    "errorGeneric": "Échec. Consultez les journaux du serveur.",
    "importBooksTitle": "Importer des livres depuis le serveur",
    "importBooksDescription": "Choisissez sur le serveur des fichiers EPUB ou audio à importer comme nouveaux livres."
  },
  "AlignmentReport": {
    "title": "Rapport d’alignement (expérimental)",
    "loading": "Chargement du rapport…",
    "notAvailable": "Aucun rapport d’alignement n’est disponible pour ce livre.",
    "untitled": "Sans titre",
    "back": "Retour",
    "close": "Fermer",
    "openFullPage": "Ouvrir en pleine page",
    "openBook": "Livre",
    "createdByJob": "Créé {relativeTime}",
    "lastGraded": "Dernière évaluation : {date}",
    "previous": {
      "title": "Rapport précédent",
      "open": "Ouvrir",
      "pruned": "détails non conservés",
      "hide": "Masquer le rapport précédent",
      "show": "Afficher le rapport précédent",
      "older": "Ancien rapport",
      "latest": "Retour au dernier rapport",
      "now": "Actuellement {value}"
    },
    "job": {
      "took": "durée : {duration}"
    },
    "verdict": {
      "excellent": "Excellent alignement",
      "strong": "Très bon alignement",
      "good": "Bon alignement",
      "fair": "Alignement passable",
      "weak": "Alignement faible",
      "failed": "Échec de l’alignement"
    },
    "judgment": {
      "approved": "Approuvé",
      "excluded": "Exclu",
      "included": "Inclus"
    },
    "stats": {
      "sentences": "Phrases alignées",
      "sentencesSub": "{aligned, number} sur {total, number}",
      "audio": "Audio placé",
      "audioSub": "{placed} sur {total}",
      "confidence": "Confiance"
    },
    "reel": {
      "title": "{count, plural, one {# piste} other {# pistes}} · {duration}",
      "titleSpine": "{count, plural, one {# chapitre} other {# chapitres}} · {sentences, plural, one {# phrase} other {# phrases}}",
      "hint": "Cliquez sur une piste pour lancer la lecture à partir de là",
      "hintSpine": "Cliquez sur un chapitre pour l’ouvrir, sur son audio pour l’écouter",
      "notOnDisk": "audio indisponible",
      "zoomIn": "Zoom avant",
      "zoomOut": "Zoom arrière",
      "mode": {
        "audio": "Afficher dans l’ordre de l’audio",
        "spine": "Afficher dans l’ordre du livre"
      },
      "minimap": "Vue d’ensemble. Faites glisser la fenêtre pour défiler, ses bords pour zoomer."
    },
    "list": {
      "title": "Chapitres",
      "selectAll": "Tout sélectionner",
      "selectNone": "Ne rien sélectionner",
      "empty": "Ce rapport ne contient aucun chapitre.",
      "sortBySpine": "Trier par position dans le livre",
      "sentences": "{aligned, number}/{total, number}",
      "sortByMatched": "Trier par phrases associées",
      "interpolated": "+{count, number}"
    },
    "bulk": {
      "selected": "{count, plural, one {# sélectionné} other {# sélectionnés}}",
      "playInOrder": "Lire dans l’ordre",
      "clear": "Effacer la sélection"
    },
    "actions": {
      "approve": "Approuver",
      "exclude": "Exclure",
      "clearJudgment": "Effacer",
      "excludeAudio": "Exclure aussi son audio",
      "restoreAudio": "Rétablir son audio",
      "include": "Inclure",
      "includeHint": "L’aligner même si une règle l’ignorerait",
      "excludeStretch": "Exclure ce passage audio",
      "restoreStretch": "Rétablir ce passage audio"
    },
    "reason": {
      "not-found": "absent de l’audio",
      "too-short": "trop court",
      "is-nav": "navigation",
      "no-text": "sans texte",
      "audio-only": "audio uniquement",
      "excluded": "ignoré"
    },
    "detail": {
      "empty": "Choisissez un chapitre pour voir ses correspondances et son audio.",
      "spine": "Section {index, number}",
      "confidence": "Confiance",
      "missing": "{count, plural, =0 {phrases, aucune manquante} one {phrases, # manquante} other {phrases, # manquantes}}",
      "files": "{count, plural, one {audio, # fichier} other {audio, # fichiers}}",
      "perSentence": "par phrase",
      "firstMatch": "Première correspondance",
      "lastMatch": "Dernière correspondance",
      "noAudioFiles": "Aucun audio n’a été placé dans ce chapitre.",
      "sharedBefore": "aussi {label}",
      "sharedAfter": "puis {label}",
      "sentenceCount": "{count, plural, one {# phrase} other {# phrases}}",
      "prev": "Précédent",
      "next": "Suivant",
      "previousProblem": "Zone à problème précédente",
      "nextProblem": "Zone à problème suivante",
      "followAlong": "Faire défiler au rythme de la narration",
      "loadingText": "Chargement du texte du chapitre…",
      "textUnavailable": "Le texte du chapitre n’a pas pu être chargé.",
      "imageAlt": "Image avec texte alternatif : {alt}",
      "imageNoAlt": "Image sans texte alternatif",
      "textHint": "Le texte estompé n’a pas été associé à la narration. Le texte barré n’y est pas lu.",
      "textUnmarkedHint": "Le passage associé n’a pas pu être localisé dans ce texte.",
      "interpolated": "{count, plural, one {# phrase interpolée} other {# phrases interpolées}}",
      "dropped": "{count, plural, one {# phrase non lue} other {# phrases non lues}}",
      "stretches": "{count, plural, one {# passage} other {# passages}}",
      "showSource": "Afficher la source",
      "sourceTitle": "Source du chapitre",
      "sourceDescription": "Le chapitre et son media overlay tels qu’enregistrés dans le livre audio-texte.",
      "xhtml": "XHTML",
      "mediaOverlay": "Media overlay",
      "readingSource": "Lecture du fichier…",
      "noOverlay": "Ce chapitre n’a pas de media overlay.",
      "overlayUnavailable": "Impossible de lire le media overlay.",
      "copy": "Copier",
      "close": "Fermer",
      "modePace": "Colorer les phrases selon le rythme de lecture",
      "modeDrift": "Signaler les phrases dont l’audio ne correspond pas au texte",
      "paceHint": "Les phrases colorées sont lues beaucoup plus lentement ou plus vite que le rythme habituel de ce chapitre.",
      "driftHint": "L’audio des phrases signalées ressemble à celui d’une phrase voisine, ou ne ressemble pas à leur propre texte.",
      "driftUnavailable": "Les données d’analyse audio et les transcriptions de ce livre sont absentes du disque : aucune comparaison n’est possible.",
      "hoverTiming": "{start} à {end} · {duration} s · {cps} caractères/s",
      "hoverHoles": "S’y ajoutent {seconds} s de segments sans texte",
      "hoverSlow": "Beaucoup plus lent que les {median} caractères/s habituels de ce chapitre",
      "hoverFast": "Beaucoup plus rapide que les {median} caractères/s habituels de ce chapitre",
      "hoverHeard": "Entendu (correspondance à {percent} %)",
      "hoverNothingHeard": "Rien n’a été entendu dans cet extrait.",
      "hoverSoundsLikeNext": "Son audio ressemble à la phrase suivante : le surlignage a donc une phrase de retard ici.",
      "hoverSoundsLikePrevious": "Son audio ressemble à la phrase précédente : le surlignage a donc une phrase d’avance ici.",
      "hoverStartsLate": "Commence trop tard. L’audio de la phrase précédente contient son début.",
      "hoverStartsEarly": "Commence trop tôt. Son audio s’ouvre sur la fin de la phrase précédente.",
      "hoverRunsOn": "Son audio déborde sur la phrase suivante.",
      "hoverMismatch": "Son audio ne ressemble pas à ce texte."
    },
    "marks": {
      "sentences": "Phrases alignées",
      "audio": "Audio placé",
      "skipped": "Ignoré(s)",
      "toCheck": "À vérifier",
      "pending": "En attente du prochain alignement"
    },
    "loose": {
      "title": "Audio non placé",
      "count": "{count, plural, one {# passage} other {# passages}} · {duration}",
      "between": "{before} → {after}",
      "beforeFirst": "avant {label}",
      "afterLast": "après {label}",
      "fromExcluded": "dans {label}, exclu",
      "unavailable": "audio indisponible",
      "showShort": "{count, plural, one {# intervalle de moins de {seconds, number} s masqué} other {# intervalles de moins de {seconds, number} s masqués}} · afficher",
      "hideShort": "Masquer {count, plural, one {# intervalle} other {# intervalles}} de moins de {seconds, number} s",
      "onlyShort": "Il ne reste que des intervalles de moins de {seconds, number} s.",
      "sort": "Trier les passages",
      "sortByLength": "Les plus longs d’abord",
      "sortByPosition": "Position dans le livre",
      "sortByTrack": "Nom de la piste"
    },
    "rule": {
      "skipped": "Ignoré par une règle",
      "skippedPending": "Inclus, sera aligné à la prochaine exécution",
      "excludedPending": "Exclu, sera ignoré à la prochaine exécution",
      "restoredPending": "Rétabli, sera aligné à la prochaine exécution",
      "signal": "{source} : {value}",
      "noText": "sans texte"
    },
    "source": {
      "linear": "hors de l’ordre de lecture",
      "nav": "document de navigation",
      "media-type": "n’est pas un document texte",
      "landmark": "point de repère",
      "content-type": "type epub",
      "guide": "guide",
      "title": "titre",
      "filename": "nom de fichier",
      "no-text": "texte"
    },
    "pending": {
      "badge": "En attente",
      "hint": "Prendra effet au prochain alignement",
      "summary": "{count, plural, one {# modification en attente} other {# modifications en attente}} du prochain alignement",
      "realign": "Réaligner maintenant"
    },
    "audio": {
      "none": "L’audio de ce rapport n’est pas disponible"
    },
    "legend": {
      "sentences": "Phrases associées",
      "andUp": "{min, number} % et plus",
      "between": "{min, number} à {max, number} %",
      "under": "moins de {max, number} %",
      "fills": "Remplissages",
      "solid": "associées",
      "soft": "déduites des voisines",
      "striped": "non lues",
      "dimmed": "ignoré",
      "gap": "sans texte",
      "track": "Bande fine : la piste audio, colorée selon la part qui a été placée",
      "help": "Comment lire la frise",
      "explain": {
        "chapters": "Chaque bloc de chapitre est coloré selon la part de ses phrases associées à la narration. Les chapitres approuvés comptent comme entièrement associés, les chapitres inclus sont affichés comme bons, les chapitres exclus sont estompés.",
        "fills": "Un remplissage plein représente les phrases associées à la narration. Un remplissage plus clair, les phrases dont le minutage a été déduit de leurs voisines. Les rayures indiquent les phrases non lues. Un contour en pointillés indique de l’audio sans texte. Les blocs estompés sont des chapitres ignorés.",
        "track": "La bande fine au-dessus de chaque bloc est la piste audio. Elle est colorée selon la part de la piste qui a été placée dans le livre.",
        "trackGood": "{min, number} % ou plus placés",
        "trackModerate": "partiellement placée",
        "trackPoor": "rien de placé",
        "trackMuted": "exclue ou vide"
      }
    }
  },
  "Player": {
    "label": "Lecteur audio",
    "play": "Lire",
    "pause": "Pause",
    "back10": "Reculer de 10 secondes",
    "forward10": "Avancer de 10 secondes",
    "wholeFile": "Fichier entier",
    "speed": "Vitesse de lecture",
    "close": "Fermer le lecteur"
  },
  "Processing": {
    "menuTitle": "Traitement",
    "startProcessing": "Lancer le traitement",
    "continue": "Continuer",
    "resync": "Resynchroniser (conserver tous les fichiers)",
    "fromSync": "Depuis l’étape d’alignement (conserver l’analyse des pistes)",
    "fromTranscription": "Depuis l’étape d’analyse (conserver l’audio)",
    "fullRestart": "Tout recommencer (supprimer tout le cache)",
    "reprocess": "Retraiter",
    "deleteCache": "Supprimer les fichiers en cache",
    "dialogTitle": "Traiter « {title} »",
    "dialogTitleReprocess": "Retraiter « {title} »",
    "dialogDescription": "Ces réglages ne s’appliquent qu’à cette exécution, sauf si vous les enregistrez par défaut.",
    "language": "Langue",
    "autoLanguage": "Auto (détecter à partir du livre)",
    "start": "Lancer le traitement",
    "starting": "Lancement…",
    "saveAsDefaults": "Lancer et enregistrer par défaut",
    "moreStartOptions": "Autres options de lancement",
    "toastStarted": "Traitement lancé",
    "toastSavedAndStarted": "Réglages enregistrés par défaut et traitement lancé",
    "toastFailed": "Échec du lancement du traitement",
    "estimatedTime": "Durée estimée : {duration}",
    "noEstimateHistory": "Historique insuffisant pour une estimation",
    "stage": {
      "TRANSCRIBE_CHAPTERS": "Analyse des pistes",
      "SYNC_CHAPTERS": "Alignement des chapitres"
    },
    "viewReport": "Voir le rapport d’alignement",
    "jobErrors": {
      "invalidLanguage": "La langue de ce livre n’est pas un code de langue valide (comme fr, pt-BR ou zh-Hans).",
      "setLanguage": "Définir la langue"
    }
  },
  "Reader": {
    "toolbar": {
      "tableOfContents": "Table des matières",
      "noTableOfContents": "Aucune table des matières disponible",
      "sleepTimer": "Minuterie de mise en veille",
      "sleepTimerOff": "Désactivée",
      "readerSettings": "Réglages du lecteur",
      "backToBook": "Retour au livre",
      "readAlongOn": "Lecture synchronisée : activée",
      "readAlongOff": "Lecture synchronisée : désactivée",
      "play": "Lire",
      "pause": "Pause",
      "buffering": "Mise en mémoire tampon",
      "previousPage": "Page précédente",
      "nextPage": "Page suivante",
      "previousFragment": "Passage précédent",
      "nextFragment": "Passage suivant",
      "skipBackward": "Reculer de 15 secondes",
      "skipForward": "Avancer de 15 secondes",
      "previousChapter": "Aller au chapitre précédent",
      "nextChapter": "Aller au chapitre suivant"
    },
    "readerSettings": {
      "title": "Réglages du lecteur",
      "applyToAllBooks": "Appliquer à tous les livres",
      "applyToAllBooksHint": "Tous les livres utiliseront les réglages de ce livre",
      "setForThisBookOnly": "Défini pour ce livre uniquement",
      "followAllBooks": "Revenir aux réglages communs à tous les livres",
      "theme": {
        "title": "Thème de couleurs",
        "schemeLight": "Clair",
        "schemeDark": "Sombre",
        "light": "Clair",
        "paper": "Papier",
        "sepia": "Sépia",
        "dark": "Sombre",
        "catppuccin": "Catppuccin",
        "cover-light": "Dynamique clair",
        "cover-dark": "Dynamique sombre"
      },
      "text": {
        "title": "Texte",
        "font": "Police",
        "publisher": "Police de l’éditeur",
        "serif": "Avec empattements",
        "sans-serif": "Sans empattements",
        "monospace": "Chasse fixe",
        "Literata": "Literata",
        "OpenDyslexic": "OpenDyslexic",
        "fontCustom": "Personnalisée",
        "fontCustomNamed": "Personnalisée ({name})",
        "fontNamePlaceholder": "Nom de la police",
        "fontUrlPlaceholder": "URL de la feuille de style",
        "fontUrlHint": "Une feuille de style qui définit la police, par exemple un lien Google Fonts",
        "fontSize": "Taille",
        "fontWeight": "Graisse",
        "letterSpacing": "Espacement des lettres",
        "default": "Par défaut",
        "tight": "Serré",
        "balanced": "Équilibré",
        "loose": "Large",
        "alignment": "Alignement",
        "alignmentLeft": "À gauche",
        "alignmentJustified": "Justifié",
        "hyphens": "Couper les mots",
        "lineHeight": "Interligne",
        "paragraphSpacing": "Espacement des paragraphes",
        "lineLength": "Longueur des lignes",
        "lineLengthCharacters": "{count, plural, one {# caractère} other {# caractères}}"
      },
      "layout": {
        "title": "Mise en page",
        "paginated": "Paginée",
        "scrolling": "Défilement",
        "columns": "Colonnes",
        "columnsAuto": "Auto",
        "columnsOne": "1",
        "columnsTwo": "2",
        "footerWidth": "Largeur du pied de page",
        "footerWidthWide": "Large",
        "footerWidthNarrow": "Étroit",
        "footerWidthFitToText": "Ajusté au texte"
      },
      "highlights": {
        "title": "Lecture synchronisée",
        "style": "Style",
        "styleHighlight": "Arrière-plan",
        "styleHighlightUnderline": "Arrière-plan + soulignement",
        "styleUnderline": "Soulignement",
        "styleTextColor": "Couleur du texte",
        "cover": "Dynamique",
        "custom": "Personnalisé",
        "customUse": "Utiliser",
        "customUsePlaceholder": "N’importe quelle couleur CSS",
        "dim": "Estomper le reste pendant la lecture",
        "dimHint": "Estompe tout sauf la phrase en cours de lecture.",
        "syncOffset": "Décalage de synchronisation"
      },
      "behavior": {
        "title": "Comportement",
        "skipAudioWhenTurningPages": "Déplacer l’audio en tournant les pages",
        "openFloating": "Ouvrir un mini-lecteur flottant en changeant d’onglet",
        "openFloatingHint": "Navigateurs basés sur Chromium uniquement. La fenêtre flottante permet de contrôler la lecture et de tourner les pages pendant que Storyteller est en arrière-plan.",
        "scrolling": "Défilement",
        "scrollingSmooth": "Fluide",
        "scrollingInstant": "Instantané",
        "scrollEngine": "Moteur de défilement",
        "scrollEngineCustom": "Personnalisé",
        "scrollEngineNative": "Natif",
        "scrollEngineCustomHint": "Généralement plus fluide, avec vitesse réglable",
        "scrollEngineNativeHint": "À essayer si le défilement fonctionne mal",
        "scrollSpeed": "Vitesse de défilement"
      }
    },
    "progress": {
      "pageOfTotal": "Page {page} sur {total}",
      "page": "Page {page}",
      "trackOfTotal": "Piste {index} sur {total}",
      "timeLeft": "Reste {time}",
      "showChapterProgress": "Afficher la progression du chapitre",
      "showBookProgress": "Afficher la progression du livre",
      "playbackPosition": "Position de lecture"
    },
    "error": {
      "book_not_found": "Livre introuvable",
      "resource_not_found": "Une partie de ce livre est manquante",
      "service_unavailable": "Le serveur est injoignable",
      "internal_error": "Le livre n’a pas pu être ouvert",
      "tryAgain": "Réessayer",
      "goBack": "Retour"
    },
    "miniPlayer": {
      "open": "Ouvrir le lecteur",
      "collapse": "Réduire",
      "collapseAria": "Réduire le lecteur",
      "backToBook": "Retour au livre",
      "stopListening": "Arrêter l’écoute",
      "positionInTrack": "Position dans cette piste",
      "backToApp": "Retour à l’application",
      "playbackError": "Erreur de lecture",
      "previousChapter": "Chapitre précédent",
      "nextChapter": "Chapitre suivant",
      "back15": "Reculer de 15 secondes",
      "forward15": "Avancer de 15 secondes"
    },
    "playbackSpeed": {
      "title": "Vitesse de lecture",
      "slower": "Plus lent",
      "faster": "Plus rapide"
    },
    "volume": {
      "title": "Volume"
    },
    "fullscreen": {
      "title": "Activer le plein écran",
      "exitFullscreen": "Quitter le plein écran"
    }
  },
  "Sharing": {
    "download": "Télécharger",
    "formats": {
      "ebook": "Ebook",
      "audiobook": "Livre audio",
      "readaloud": "Livre audio-texte",
      "all": "Tous les formats"
    },
    "summary": "{count, plural, one {# livre} other {# livres}} · {size}",
    "share": "Partager",
    "sendToKindle": "Envoyer vers Kindle",
    "shareFile": "Partager le fichier",
    "shareFailed": "Impossible de partager ce fichier",
    "copyLink": "Copier le lien",
    "linkCopied": "Lien copié",
    "moreActions": "Plus d’actions",
    "kindle": {
      "sending": "Envoi vers Kindle…",
      "sent": "{count, plural, one {Envoyé vers votre Kindle} other {# livres envoyés vers votre Kindle}}",
      "skipped": "{count, plural, one {# livre sans ebook a été écarté} other {# livres sans ebook ont été écartés}}",
      "failed": "Impossible d’envoyer vers Kindle",
      "smtpNotConfigured": "L’envoi d’e-mails n’est pas configuré sur ce serveur",
      "smtpNotConfiguredHint": "Demandez à un administrateur de configurer les e-mails dans les paramètres du serveur.",
      "openEmailSettings": "Paramètres d’e-mail",
      "refusal": {
        "no-ebook": "Aucun ebook à envoyer",
        "too-many": "Kindle accepte jusqu’à {max} livres à la fois",
        "too-large": "Kindle accepte jusqu’à {max} à la fois"
      },
      "addressTitle": "Votre adresse Kindle",
      "addressDescription": "Amazon l’affiche dans Gérer votre contenu et vos appareils, puis Préférences, puis Paramètres des documents personnels.",
      "nameLabel": "Nom",
      "namePlaceholder": "Paperwhite",
      "addressLabel": "Adresse e-mail Kindle",
      "approveSender": "Ajoutez cette adresse aux expéditeurs approuvés sur la même page Amazon, sinon votre Kindle ne recevra pas les livres.",
      "saveAndSend": "Enregistrer et envoyer",
      "saveFailed": "Impossible d’enregistrer votre adresse Kindle",
      "pickTitle": "Envoyer vers Kindle",
      "pickDescription": "Choisissez la ou les adresses Kindle de destination.",
      "defaultBadge": "Par défaut",
      "send": "Envoyer",
      "shiftHint": "maintenez Maj pour envoyer à l’adresse par défaut"
    }
  }
};

export = messages;
