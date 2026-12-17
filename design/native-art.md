# Native Samsung Art Mode

SART's optional native integration is separate from its normal artwork player. It is offered only on supported Frame models when the required native services are available. It does not turn other TVs into a Frame or replace Samsung firmware.

SART has been tested with Samsung Art API 4.3 and 6.0. The version is diagnostic information. A new version can work without an app update if Samsung keeps the same behaviour.

At startup, SART checks for a valid version reply, Art Mode status, a readable My Photos list and the current artwork. An empty personal library is valid. If several services answer, only a host that passes these read checks can receive artwork commands. SART also checks that its encrypted transfer worker can start. Previews are downloaded on demand. Each transfer still verifies the TV address, encryption and certificate.

If Samsung changes a required response or transfer protocol, the affected feature can still need an update. When testing new firmware, check discovery, previews, duplicate handling, upload, selection and visible handoff separately. Use a temporary test image for write and removal checks.

Samsung can allow previews while blocking uploads with permission error `-2`. Open Samsung Art on the TV to review any pending terms. Return to SART to retry. SART never accepts terms or repeats a refused upload automatically.

## Data flow

1. Detect and verify the native Art service host; bind requests to that connection.
2. Check that the saved copy still exists in My Photos. Match originals by file hash and styled copies by source hash and the versioned appearance settings. Older records without a source hash require an exact exported file match.
3. Transfer through the pinned TLS client and verify the saved native image identifier.
4. For a styled copy, confirm Samsung's extra mat is disabled before selecting it.
5. Verify selection and request native Art Mode; require acknowledgement/readback before reporting success.

Samsung's native app owns display, sensors, sleep and power settings after handoff. SART's own copy remains separate. Cancelling stale work must not affect a newer connection.

## Management

The native collection manager reads eligible personal-photo records, loads bounded authenticated previews, and keeps store content outside deletion controls. Deletion requires explicit selection/confirmation and verifies that unrelated records remain after readback. Native originals and styled exports have separate identities. Deleting a native copy does not remove its SART original.

## Limits and privacy

A detected capability does not establish successful upload or visible handoff. Test foreground behaviour and persistence on the intended platform. Device inventories, service endpoints, native image selections, personal library records and acceptance evidence stay in private local storage; public documentation contains no live device identity or network configuration.
