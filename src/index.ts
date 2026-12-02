import app from './app';

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`AutoStudio 360 Backend running on port ${PORT}`);
});
