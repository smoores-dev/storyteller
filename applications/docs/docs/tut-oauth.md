---
title: Setting up OAuth
---

## Authentication providers

If you'd like to set up an OAuth provider for Storyteller, you can do so here.
If you don't have any idea what OAuth or OIDC are, you can just skip this page!

![Image of authentication settings](/img/v3-settings-authentication.png)

### Setting the `AUTH_URL` environment variable

In order to use OAuth, you _must_ set the `AUTH_URL` environment variable in
your container. It should be set to your Storyteller server's origin (scheme +
hostname), with the path `/api/v2/auth`. So if you access your Storyteller
instance at `https://storyteller.example.com`, then you should set `AUTH_URL` to
`https://storyteller.example.com/api/v2/auth`.

### Configuring a provider

Storyteller supports a large number of built-in providers, like Auth0, Keycloak,
etc. Since you're self-hosting, though, you'll likely want to set up a custom
provider with a self-hosted auth service like Authelia.

Follow the guidelines for your chosen provider to obtain a client ID and client
secret. Set the callback URL in your provider's settings to the one provided by
the Storyteller settings.

:::info Callback URLs

Your provider's callback URL is tied to the provider's name in the Storyteller
settings. If you change the provider's name, don't forget to update the callback
URL in the provider's settings!

:::

### Automatic account creation

By default, users must be invited before they can sign in with OAuth. If you'd
like to allow users to create accounts automatically when they sign in with a
custom OIDC provider, enable the "Allow registration" option for that provider.

New users created this way will be given basic permissions (read, download, and
list books).

#### Group-based permissions

If your OIDC provider includes a `groups` claim in its userinfo response, you
can map those groups to specific permissions. When group permissions are
configured:

- Users in a configured group will receive the permissions mapped to that group
- Users in multiple groups will receive the combined permissions from all
  matching groups
- Users not in any configured group will be denied access

This allows you to control access and permissions based on your identity
provider's group membership.

#### Disabling password login

Once you have configured an authentication provider with a group that grants the
"Change server settings" permission, you can disable password-based login
entirely. This will hide the username/password form on the login page and
prevent email-based invites.

:::warning OPDS Compatibility

Most OPDS clients do not support OAuth authentication. If you rely on OPDS
access to your library, you should keep password login enabled.

:::

### Linking accounts

Once you've configured a provider, you can link your existing account to your
profile from your provider. Navigate to the Account page on your Storyteller
instance, and click the "Link to &lt;Your provider&gt;" button. Follow the OAuth
flow and sign in with your provider. You will be redirected back to Storyteller,
and now you'll be able to sign in with OAuth in the future!

### Signing in with OAuth

After one or more OAuth/OIDC providers have been configured, the login page will
display a login option for each one. Clicking one of the buttons will initiate
the login flow for that provider. You will still be able to log in with your
username and password if needed.
