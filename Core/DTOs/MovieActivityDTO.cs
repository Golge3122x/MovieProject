namespace Core.DTOs;

public sealed class MovieActivityDTO
{
    public int MovieID { get; set; }
    public int LikeCount { get; set; }
    public int DislikeCount { get; set; }
    public int CommentCount { get; set; }
}
