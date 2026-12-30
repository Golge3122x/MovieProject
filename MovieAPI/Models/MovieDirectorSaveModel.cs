namespace MovieAPI.Models
{
    public class MovieDirectorSaveModel
    {
        public int DirectorID { get; set; }
        public int MovieID { get; set; }
        public bool IsNew { get; set; }
        public int OldMovieID { get; set; }
        public int OldDirectorID { get; set; }
    }
}
