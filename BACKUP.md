# Database backup (manual)

MongoDB Atlas free plan does not take automatic backups. Take one every week.

1. Install "MongoDB Database Tools" from mongodb.com.
2. In Atlas, open your cluster, choose Connect and copy the connection string.
3. In the terminal, run mongodump with that string and an output folder that has the date in its name.
4. Copy the folder to a safe place such as Google Drive.
5. To restore, use mongorestore with the same connection string and that folder.

Never save the connection string or password in GitHub or in any chat.
